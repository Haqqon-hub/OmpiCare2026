import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { LevelKasus, SlhsStatus } from "@/lib/supabase/types";
import {
  hitungReputasiServer,
  hitungTrustScoreServer,
} from "@/lib/server/domain-rules";

/**
 * Menghitung ulang skor_kepercayaan SPPG (0-100) berdasarkan data aktual di DB
 * sesuai rumus docs/TRUST_AND_SAFETY.md §9.
 */
export async function rekalkulasiTrustScoreSppg(sppgId: string): Promise<{
  skor: number;
  label: "Baik" | "Cukup" | "Perlu perhatian";
}> {
  const admin = createAdminClient();
  const { data: sppg } = await admin
    .from("sppg")
    .select("id, slhs_status, slhs_berlaku")
    .eq("id", sppgId)
    .maybeSingle();

  if (!sppg) {
    return { skor: 0, label: "Perlu perhatian" };
  }

  // Evaluasi status SLHS dinamis bila slhs_berlaku tersedia
  let effectiveSlhs = sppg.slhs_status as SlhsStatus;
  if (sppg.slhs_berlaku) {
    const sisaHari =
      (new Date(sppg.slhs_berlaku).getTime() - Date.now()) / (24 * 3600_000);
    if (sisaHari < 0) effectiveSlhs = "kedaluwarsa";
    else if (sisaHari < 30 && effectiveSlhs === "aktif") {
      effectiveSlhs = "segera_berakhir";
    }
  }

  const batas90Hari = new Date(Date.now() - 90 * 24 * 3600_000).toISOString();
  const batas30Hari = new Date(Date.now() - 30 * 24 * 3600_000).toISOString();

  const { data: kasus90 } = await admin
    .from("kasus")
    .select("id, level, hasil_akhir, dibuka_at")
    .eq("sppg_id", sppgId)
    .gte("dibuka_at", batas90Hari);

  const kasusList = (kasus90 ?? []) as Array<{
    id: string;
    level: LevelKasus;
    hasil_akhir: string | null;
    dibuka_at: string;
  }>;

  // Hitung rata-rata waktu respons hak jawab untuk kasus level >= sinyal
  const kasusPerluRespons = kasusList.filter(
    (k) => k.level !== "masuk" && k.level !== "ditolak"
  );

  let rataJamHakJawab: number | null = null;
  if (kasusPerluRespons.length > 0) {
    const kasusIds = kasusPerluRespons.map((k) => k.id);
    const { data: tanggapanRows } = await admin
      .from("tanggapan_sppg")
      .select("kasus_id, created_at")
      .in("kasus_id", kasusIds)
      .eq("disembunyikan", false)
      .order("created_at", { ascending: true });

    const earliestByKasus = new Map<string, string>();
    for (const t of tanggapanRows ?? []) {
      if (!earliestByKasus.has(t.kasus_id)) {
        earliestByKasus.set(t.kasus_id, t.created_at);
      }
    }

    let totalJam = 0;
    for (const k of kasusPerluRespons) {
      const tAt = earliestByKasus.get(k.id);
      if (!tAt) {
        // Belum menanggapi kasus aktif -> penalti waktu tinggi (999 jam)
        totalJam += 999;
      } else {
        const diffJam = Math.max(
          0,
          (new Date(tAt).getTime() - new Date(k.dibuka_at).getTime()) / 3600_000
        );
        totalJam += diffJam;
      }
    }
    rataJamHakJawab = totalJam / kasusPerluRespons.length;
  }

  // Hitung jumlah laporan apresiasi non-duplikat dalam 30 hari terakhir
  const { count: apresiasiCount } = await admin
    .from("laporan")
    .select("id", { count: "exact", head: true })
    .eq("sppg_id", sppgId)
    .eq("tingkat", "apresiasi")
    .eq("duplikat", false)
    .gte("created_at", batas30Hari);

  const hasil = hitungTrustScoreServer({
    slhs_status: effectiveSlhs,
    kasus90Hari: kasusList.map((k) => ({
      level: k.level,
      hasil_akhir: k.hasil_akhir,
    })),
    rataJamHakJawab,
    apresiasi30Hari: apresiasiCount ?? 0,
  });

  await admin
    .from("sppg")
    .update({ skor_kepercayaan: hasil.skor })
    .eq("id", sppgId);

  return hasil;
}

/**
 * Mengirim peringatan dini antar-sekolah ke seluruh sekolah di bawah SPPG terkait
 * (kecuali sekolah tempat laporan pemicu berasal bila dispesifikasikan, sesuai ARCHITECTURE §5.1).
 */
export async function kirimPeringatanAntarSekolah(
  kasusId: string,
  sppgId: string,
  sekolahPelaporId?: string | null
): Promise<number> {
  const admin = createAdminClient();
  const { data: sekolahRows } = await admin
    .from("sekolah")
    .select("id")
    .eq("sppg_id", sppgId);

  const semuaSekolah = (sekolahRows ?? []).map((s) => s.id as string);
  if (semuaSekolah.length === 0) return 0;

  // Utamakan sekolah lain yang dilayani dapur yang sama; jika dapur hanya punya 1 sekolah,
  // tetap kirim ke sekolah tersebut agar tidak ada peringatan yang hilang.
  const targetIds =
    sekolahPelaporId && semuaSekolah.length > 1
      ? semuaSekolah.filter((id) => id !== sekolahPelaporId)
      : semuaSekolah;

  const rows = targetIds.map((sekolah_id) => ({
    kasus_id: kasusId,
    sekolah_id,
  }));

  const { data: inserted } = await admin
    .from("peringatan")
    .upsert(rows, { onConflict: "kasus_id,sekolah_id", ignoreDuplicates: true })
    .select("id");

  return inserted?.length ?? 0;
}

/**
 * Menghitung ulang reputasi pelapor (0.50 - 1.50) berdasarkan riwayat kasus dari laporannya
 * sesuai docs/TRUST_AND_SAFETY.md §5.
 */
export async function rekalkulasiReputasiPelapor(
  pelaporId: string
): Promise<number> {
  const admin = createAdminClient();
  const { data: laporanUser } = await admin
    .from("laporan")
    .select("kasus_id, duplikat")
    .eq("pelapor_id", pelaporId)
    .eq("duplikat", false)
    .not("kasus_id", "is", null);

  const kasusIds = Array.from(
    new Set(
      (laporanUser ?? [])
        .map((l) => l.kasus_id as string | null)
        .filter((x): x is string => Boolean(x))
    )
  );

  if (kasusIds.length === 0) {
    return 1.0;
  }

  const { data: kasusRows } = await admin
    .from("kasus")
    .select("id, level, hasil_akhir")
    .in("id", kasusIds);

  const { data: tolakPalsuLogs } = await admin
    .from("status_log")
    .select("kasus_id")
    .in("kasus_id", kasusIds)
    .eq("aksi", "tolak_palsu");

  const palsuSet = new Set((tolakPalsuLogs ?? []).map((l) => l.kasus_id));

  let terverifikasiCount = 0;
  let ditolakPalsuCount = 0;

  for (const k of kasusRows ?? []) {
    if (k.level === "ditolak") {
      if (palsuSet.has(k.id)) {
        ditolakPalsuCount += 1;
      }
    } else if (
      k.level === "waspada" ||
      k.level === "terkonfirmasi" ||
      (k.level === "selesai" && k.hasil_akhir !== "tidak_terbukti")
    ) {
      terverifikasiCount += 1;
    }
  }

  const reputasiBaru = hitungReputasiServer(
    terverifikasiCount,
    ditolakPalsuCount
  );

  await admin
    .from("profiles")
    .update({ reputasi: reputasiBaru })
    .eq("id", pelaporId);

  return reputasiBaru;
}

export async function rekalkulasiReputasiSemuaPelaporKasus(
  kasusId: string
): Promise<void> {
  const admin = createAdminClient();
  const { data: rows } = await admin
    .from("laporan")
    .select("pelapor_id")
    .eq("kasus_id", kasusId);

  const pelaporIds = Array.from(
    new Set((rows ?? []).map((r) => r.pelapor_id as string))
  );
  for (const pid of pelaporIds) {
    await rekalkulasiReputasiPelapor(pid);
  }
}
