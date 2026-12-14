// Level kasus, klaster 72 jam, visibilitas publik, peringatan, dan persetujuan admin.
// Sumber aturan: docs/TRUST_AND_SAFETY.md §4 & §8. Tipe mengikuti enum di lib/supabase/types.ts.

import type { LevelKasus } from "@/lib/supabase/types";

export type PeranKonfirmator = "sekolah" | "guru" | "puskesmas";
export type HasilLab = "positif" | "negatif";

export interface LaporanRingkas {
  pelaporId: string;
  skor: number;
  waktu: Date;
}

export interface InputLevelKasus {
  laporan: LaporanRingkas[];
  konfirmasi: null | { oleh: PeranKonfirmator };
  disetujuAdmin: boolean;
  hasilLab: HasilLab | null;
  tindakLanjut: boolean;
  ditolak: boolean;
}

export interface LaporanKlaster {
  dapurId: string;
  waktu: Date;
}

export interface KasusAktifKlaster {
  id: string;
  dapurId: string;
  mulai: Date;
}

export interface SekolahPenerima {
  id: string;
  sppgId: string;
}

export interface AksiAdmin {
  jenis: "tolak" | "tutup" | string;
  levelKasus: LevelKasus;
}

const JAM = 3600_000;
const JENDELA_SINYAL_MS = 24 * JAM;
const JENDELA_KLASTER_MS = 72 * JAM;
const LEVEL_TERBUKA_PUBLIK: readonly LevelKasus[] = [
  "sinyal",
  "waspada",
  "terkonfirmasi",
  "selesai",
];
const LEVEL_TAMPIL_NAMA_DAPUR: readonly LevelKasus[] = [
  "waspada",
  "terkonfirmasi",
  "selesai",
];

export function hitungSkorKasus24Jam(
  laporan: LaporanRingkas[],
  now: Date
): { skor24Jam: number; pelaporIndependen: number } {
  const nowMs = now.getTime();
  const dalam24Jam = laporan.filter((l) => {
    const selisih = nowMs - l.waktu.getTime();
    return selisih >= 0 && selisih <= JENDELA_SINYAL_MS;
  });

  const totalMentah = dalam24Jam.reduce((acc, l) => acc + l.skor, 0);
  const skor24Jam = Math.round(totalMentah * 100) / 100;
  const pelaporIndependen = new Set(
    dalam24Jam.filter((l) => l.skor > 0).map((l) => l.pelaporId)
  ).size;

  return { skor24Jam, pelaporIndependen };
}

export function hitungLevel(k: InputLevelKasus, now: Date): LevelKasus {
  if (k.ditolak) return "ditolak";
  if (k.tindakLanjut || k.hasilLab === "negatif") return "selesai";

  const { skor24Jam, pelaporIndependen } = hitungSkorKasus24Jam(k.laporan, now);
  const memenuhiSinyal = skor24Jam >= 3.0 && pelaporIndependen >= 2;
  const memenuhiWaspada = memenuhiSinyal && Boolean(k.konfirmasi) && k.disetujuAdmin;

  if (memenuhiWaspada && k.hasilLab === "positif") return "terkonfirmasi";
  if (memenuhiWaspada) return "waspada";
  if (memenuhiSinyal) return "sinyal";
  return "masuk";
}

export function kelompokkanKasus(
  laporan: LaporanKlaster,
  kasusAktif: KasusAktifKlaster[]
): string | null {
  const waktuLaporan = laporan.waktu.getTime();
  const cocok = kasusAktif.find((k) => {
    if (k.dapurId !== laporan.dapurId) return false;
    const selisih = waktuLaporan - k.mulai.getTime();
    return selisih >= 0 && selisih < JENDELA_KLASTER_MS;
  });
  return cocok ? cocok.id : null;
}

export function visibilitasPublik(level: LevelKasus): {
  tampil: boolean;
  namaDapur: boolean;
} {
  return {
    tampil: LEVEL_TERBUKA_PUBLIK.includes(level),
    namaDapur: LEVEL_TAMPIL_NAMA_DAPUR.includes(level),
  };
}

export function penerimaPeringatan(
  kasus: { dapurId: string; level: LevelKasus },
  daftarSekolah: SekolahPenerima[],
  sekolahPelaporId?: string | null
): SekolahPenerima[] {
  if (kasus.level === "masuk" || kasus.level === "ditolak") {
    return [];
  }

  const sekolahDapur = daftarSekolah.filter((s) => s.sppgId === kasus.dapurId);
  if (sekolahPelaporId && sekolahDapur.length > 1) {
    return sekolahDapur.filter((s) => s.id !== sekolahPelaporId);
  }
  return sekolahDapur;
}

export function bolehEksekusi(aksi: AksiAdmin, daftarAdmin: string[]): boolean {
  const perluDuaAdmin =
    (aksi.jenis === "tolak" &&
      (aksi.levelKasus === "waspada" || aksi.levelKasus === "terkonfirmasi")) ||
    (aksi.jenis === "tutup" && aksi.levelKasus === "terkonfirmasi");

  const butuh = perluDuaAdmin ? 2 : 1;
  return new Set(daftarAdmin.filter(Boolean)).size >= butuh;
}

export function transisiStatusValid(
  dari: LevelKasus,
  ke: LevelKasus,
  syarat?: { adaKonfirmasi?: boolean; adaLabPositif?: boolean }
): { valid: boolean; alasan?: string } {
  if (dari === ke) {
    return { valid: false, alasan: `Kasus sudah berada pada status '${ke}'.` };
  }
  if (dari === "ditolak" || dari === "selesai") {
    return { valid: false, alasan: `Status terminal '${dari}' tidak dapat diubah lagi.` };
  }
  if (ke === "waspada" && !syarat?.adaKonfirmasi) {
    return { valid: false, alasan: "Membutuhkan konfirmasi sekolah/guru/Puskesmas." };
  }
  if (ke === "terkonfirmasi" && !syarat?.adaLabPositif) {
    return { valid: false, alasan: "Membutuhkan hasil lab positif." };
  }
  return { valid: true };
}
