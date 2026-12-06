import "server-only";
import type {
  KategoriLaporan,
  LevelKasus,
  Peran,
  SlhsStatus,
  TingkatLaporan,
} from "@/lib/supabase/types";

// ============================================================================
// Server Domain Rules — Sesuai persis dengan docs/TRUST_AND_SAFETY.md
// Dirancang di lib/server/ agar tidak menimbulkan konflik merge dengan file
// milik Anggota 3 (lib/scoring.ts, lib/level.ts, lib/trust.ts, dll.).
// ============================================================================

const BOBOT_PERAN: Record<Peran, number> = {
  publik: 1.0,
  siswa: 1.0,
  guru: 3.0,
  sekolah: 3.0,
  puskesmas: 5.0,
  admin: 5.0,
  sppg: 0,
};

export interface InputSkorServer {
  peran: Peran;
  tingkat: TingkatLaporan;
  kategori: KategoriLaporan[];
  reputasi: number;
  fotoLolosModerasi?: boolean;
  fotoUmurJam?: number;
  adaBuktiMedis: boolean;
  umurAkunHari: number;
  jarakKm?: number | null;
  duplikat: boolean;
}

export function hitungSkorLaporanServer(input: InputSkorServer): number {
  if (input.duplikat) return 0;

  const bobotPeran = BOBOT_PERAN[input.peran] ?? 1.0;

  let faktorTingkat = 0;
  if (input.tingkat === "darurat") {
    faktorTingkat = 1.0;
  } else if (input.tingkat === "kualitas") {
    const hanyaPorsiKurang =
      input.kategori.length > 0 &&
      input.kategori.every((k) => k === "porsi_kurang");
    faktorTingkat = hanyaPorsiKurang ? 0 : 0.5;
  } else {
    faktorTingkat = 0;
  }

  if (faktorTingkat === 0) return 0;

  const faktorReputasi = Math.min(1.5, Math.max(0.5, input.reputasi));

  let faktorBukti = 1.0;
  if (
    input.fotoLolosModerasi === true &&
    typeof input.fotoUmurJam === "number" &&
    input.fotoUmurJam <= 48
  ) {
    faktorBukti += 0.25;
  }
  if (input.adaBuktiMedis) {
    faktorBukti += 0.5;
  }
  faktorBukti = Math.min(1.75, faktorBukti);

  let faktorIndependensi = 1.0;
  if (input.umurAkunHari < 7) {
    faktorIndependensi *= 0.5;
  }
  if (typeof input.jarakKm === "number" && input.jarakKm > 10) {
    faktorIndependensi *= 0.5;
  }

  const raw =
    bobotPeran *
    faktorTingkat *
    faktorReputasi *
    faktorBukti *
    faktorIndependensi;

  return Math.max(0, Math.round(raw * 100) / 100);
}

export interface RiwayatLaporanRingkas {
  pelapor_id: string;
  sppg_id: string;
  device_hash: string | null;
  ip_hash: string | null;
  created_at: string;
}

export function cekDuplikatServer(
  baru: {
    pelapor_id: string;
    sppg_id: string;
    device_hash: string | null;
    ip_hash: string | null;
    waktu: Date;
  },
  riwayat24Jam: RiwayatLaporanRingkas[]
): boolean {
  const nowMs = baru.waktu.getTime();
  const JAM_24 = 24 * 3600_000;
  const JAM_1 = 1 * 3600_000;

  for (const r of riwayat24Jam) {
    if (r.sppg_id !== baru.sppg_id) continue;
    const selisihMs = nowMs - new Date(r.created_at).getTime();
    if (selisihMs < 0) continue;

    if (r.pelapor_id === baru.pelapor_id && selisihMs <= JAM_24) {
      return true;
    }
    if (
      baru.device_hash &&
      r.device_hash &&
      baru.device_hash === r.device_hash &&
      selisihMs <= JAM_1
    ) {
      return true;
    }
    if (
      baru.ip_hash &&
      r.ip_hash &&
      baru.ip_hash === r.ip_hash &&
      selisihMs <= JAM_1
    ) {
      return true;
    }
  }

  return false;
}

export function evaluasiNaikKeSinyal(
  laporanKasus: Array<{
    pelapor_id: string;
    skor: number;
    duplikat: boolean;
    created_at: string;
  }>,
  now: Date = new Date()
): { skor24Jam: number; pelaporIndependen: number; memenuhiSinyal: boolean } {
  const batas24Jam = now.getTime() - 24 * 3600_000;
  let skor24Jam = 0;
  const pelaporIndependenSet = new Set<string>();

  for (const l of laporanKasus) {
    const skorNum = Number(l.skor) || 0;
    const waktuMs = new Date(l.created_at).getTime();
    if (waktuMs >= batas24Jam) {
      skor24Jam += skorNum;
    }
    if (!l.duplikat && skorNum > 0) {
      pelaporIndependenSet.add(l.pelapor_id);
    }
  }

  skor24Jam = Math.round(skor24Jam * 100) / 100;
  const pelaporIndependen = pelaporIndependenSet.size;
  return {
    skor24Jam,
    pelaporIndependen,
    memenuhiSinyal: skor24Jam >= 3.0 && pelaporIndependen >= 2,
  };
}

export function butuhPersetujuanDuaAdmin(
  levelSaatIni: LevelKasus,
  targetLevel: LevelKasus
): boolean {
  if (
    targetLevel === "ditolak" &&
    (levelSaatIni === "waspada" || levelSaatIni === "terkonfirmasi")
  ) {
    return true;
  }
  if (targetLevel === "selesai" && levelSaatIni === "terkonfirmasi") {
    return true;
  }
  return false;
}

export function hitungReputasiServer(
  terverifikasiCount: number,
  ditolakPalsuCount: number
): number {
  const nilai = 1.0 + 0.1 * terverifikasiCount - 0.25 * ditolakPalsuCount;
  return Math.round(Math.min(1.5, Math.max(0.5, nilai)) * 100) / 100;
}

export function hitungTrustScoreServer(params: {
  slhs_status: SlhsStatus;
  kasus90Hari: Array<{
    level: LevelKasus;
    hasil_akhir: string | null;
  }>;
  rataJamHakJawab: number | null;
  apresiasi30Hari: number;
}): { skor: number; label: "Baik" | "Cukup" | "Perlu perhatian" } {
  let komponenSlhs = 0;
  if (params.slhs_status === "aktif") komponenSlhs = 40;
  else if (params.slhs_status === "segera_berakhir") komponenSlhs = 25;

  let penaltiInsiden = 0;
  for (const k of params.kasus90Hari) {
    if (k.hasil_akhir === "tidak_terbukti") continue;
    if (k.level === "terkonfirmasi" || k.hasil_akhir === "terbukti") {
      penaltiInsiden += 20;
    } else if (k.level === "waspada" || k.level === "selesai") {
      penaltiInsiden += 10;
    }
  }
  const komponenInsiden = Math.max(0, 30 - penaltiInsiden);

  let komponenRespons = 0;
  if (params.rataJamHakJawab === null) {
    komponenRespons = 20;
  } else if (params.rataJamHakJawab < 24) {
    komponenRespons = 20;
  } else if (params.rataJamHakJawab < 72) {
    komponenRespons = 10;
  }

  const komponenApresiasi = Math.min(10, params.apresiasi30Hari / 2);

  const total = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        komponenSlhs + komponenInsiden + komponenRespons + komponenApresiasi
      )
    )
  );

  const label =
    total >= 80 ? "Baik" : total >= 60 ? "Cukup" : "Perlu perhatian";

  return { skor: total, label };
}

export function sanitizeCatatanPII(teks: string | null | undefined): string | null {
  if (!teks) return null;
  let hasil = teks.trim();
  if (!hasil) return null;

  // Sensor email
  hasil = hasil.replace(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    "[email-disensor]"
  );
  // Sensor NIK 16 digit
  hasil = hasil.replace(/\b\d{16}\b/g, "[nik-disensor]");
  // Sensor nomor telepon Indonesia (+62 / 62 / 08 diikuti 8-12 digit)
  hasil = hasil.replace(
    /(\+62|62|0)8[1-9][0-9\s.-]{6,13}[0-9]/g,
    "[telepon-disensor]"
  );

  return hasil.slice(0, 500);
}

export function buatKandidatKodeLacak(now: Date = new Date()): string {
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const num = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, "0");
  return `CD-${yy}${mm}-${num}`;
}

export function hitungJarakKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}
