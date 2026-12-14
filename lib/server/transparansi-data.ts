import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  ExportKasusRow,
  TransparansiData,
} from "@/lib/transparansi-types";

function hasSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

function buildFallbackTransparansiData(): TransparansiData {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();

  const sampelPublik: ExportKasusRow[] = [
    {
      id: "33333333-3333-4333-8333-333333333301",
      level: "waspada",
      kecamatan: "Tembalang",
      sppg_kode: "SPPG-TMG-01",
      sppg_nama: "[Simulasi] Dapur SPPG Tembalang 01",
      jumlah_laporan: 2,
      jumlah_sekolah_terdampak: 3,
      jumlah_tanggapan: 1,
      dibuka_at: hoursAgo(8),
      ditutup_at: null,
      hasil_akhir: null,
      is_simulasi: true,
    },
    {
      id: "33333333-3333-4333-8333-333333333302",
      level: "terkonfirmasi",
      kecamatan: "Banyumanik",
      sppg_kode: "SPPG-BYM-01",
      sppg_nama: "[Simulasi] Dapur SPPG Banyumanik 01",
      jumlah_laporan: 3,
      jumlah_sekolah_terdampak: 2,
      jumlah_tanggapan: 1,
      dibuka_at: hoursAgo(20),
      ditutup_at: null,
      hasil_akhir: null,
      is_simulasi: true,
    },
    {
      id: "33333333-3333-4333-8333-333333333303",
      level: "sinyal",
      kecamatan: "Pedurungan",
      sppg_kode: null,
      sppg_nama: null,
      jumlah_laporan: 2,
      jumlah_sekolah_terdampak: 1,
      jumlah_tanggapan: 0,
      dibuka_at: hoursAgo(3),
      ditutup_at: null,
      hasil_akhir: null,
      is_simulasi: true,
    },
    {
      id: "33333333-3333-4333-8333-333333333304",
      level: "selesai",
      kecamatan: "Semarang Tengah",
      sppg_kode: "SPPG-SMT-01",
      sppg_nama: "[Simulasi] Dapur SPPG Semarang Tengah 01",
      jumlah_laporan: 2,
      jumlah_sekolah_terdampak: 1,
      jumlah_tanggapan: 2,
      dibuka_at: hoursAgo(72),
      ditutup_at: hoursAgo(26),
      hasil_akhir: "Perbaikan sanitasi peralatan masak selesai diverifikasi",
      is_simulasi: true,
    },
  ];

  return {
    label_sumber: "Data simulasi OmpiCare",
    mode_simulasi_lokal: true,
    ringkasan: {
      laporan_bulan_ini: 14,
      persentase_ditindaklanjuti: 80,
      rata_jam_respons: 4.5,
      dapur_slhs_aktif: 5,
      total_dapur: 8,
    },
    moderasi: {
      kasus_masuk_menunggu: 1,
      kasus_diverifikasi: 4,
      kasus_selesai: 1,
      kasus_ditolak_total: 1,
      kasus_ditolak_tidak_cukup_bukti: 1,
      kasus_ditolak_terindikasi_palsu: 0,
      bukti_disetujui: 6,
      bukti_menunggu: 2,
      bukti_ditolak: 1,
    },
    kecamatan_options: [
      "Banyumanik",
      "Pedurungan",
      "Semarang Tengah",
      "Tembalang",
    ],
    sampel_publik: sampelPublik,
  };
}

/**
 * Memuat statistik agregat transparansi moderasi & pratinjau data terbuka CSV.
 * Tidak pernah memuat PII, pelapor_id, phone_hash, device_hash, atau ip_hash.
 */
export async function getTransparansiData(): Promise<TransparansiData> {
  if (!hasSupabaseEnv()) {
    return buildFallbackTransparansiData();
  }

  try {
    const admin = createAdminClient();
    const now = new Date();
    const awalBulanIso = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    ).toISOString();

    const [
      { data: sppgRows },
      { data: semuaKasus },
      { data: laporanBulanIni },
      { data: buktiStats },
      { data: tolakLogs },
      { data: publikRows },
    ] = await Promise.all([
      admin.from("sppg").select("id, slhs_status"),
      admin
        .from("kasus")
        .select("id, sppg_id, level, dibuka_at, ditutup_at, hasil_akhir"),
      admin
        .from("laporan")
        .select("id")
        .gte("created_at", awalBulanIso),
      admin.from("laporan_bukti").select("id, moderasi"),
      admin
        .from("status_log")
        .select("aksi, kasus_id, created_at")
        .in("aksi", ["tolak", "tolak_palsu", "naik_level"]),
      admin
        .from("v_kasus_publik")
        .select(
          "id, level, kecamatan, sppg_kode, sppg_nama, jumlah_laporan, jumlah_sekolah_terdampak, jumlah_tanggapan, dibuka_at, ditutup_at, hasil_akhir, is_simulasi",
        )
        .order("dibuka_at", { ascending: false })
        .limit(50),
    ]);

    const sppgList = sppgRows ?? [];
    const kasusList = semuaKasus ?? [];
    const lapBulanList = laporanBulanIni ?? [];
    const buktiList = buktiStats ?? [];

    const totalSppg = sppgList.length;
    const sppgSlhsAktif = sppgList.filter(
      (s) => s.slhs_status === "aktif",
    ).length;

    const kasusValid = kasusList.filter((k) => k.level !== "ditolak");
    const kasusDitindaklanjuti = kasusValid.filter((k) =>
      ["waspada", "terkonfirmasi", "selesai"].includes(k.level),
    ).length;
    const persentaseDitindaklanjuti =
      kasusValid.length > 0
        ? Math.round((kasusDitindaklanjuti / kasusValid.length) * 100)
        : 100;

    const firstResponseByKasus = new Map<string, number>();
    for (const log of tolakLogs ?? []) {
      if (!log.kasus_id) continue;
      const tMs = new Date(log.created_at).getTime();
      const prev = firstResponseByKasus.get(log.kasus_id);
      if (!prev || tMs < prev) {
        firstResponseByKasus.set(log.kasus_id, tMs);
      }
    }

    let sumJamRespons = 0;
    let countRespons = 0;
    for (const k of kasusList) {
      const respMs =
        firstResponseByKasus.get(k.id) ??
        (k.ditutup_at ? new Date(k.ditutup_at).getTime() : null);
      if (respMs) {
        const diffJam = Math.max(
          0.5,
          (respMs - new Date(k.dibuka_at).getTime()) / 3600_000,
        );
        sumJamRespons += diffJam;
        countRespons += 1;
      }
    }
    const rataJamRespons =
      countRespons > 0
        ? Math.round((sumJamRespons / countRespons) * 10) / 10
        : 4;

    const ditolakPalsuKasus = new Set(
      (tolakLogs ?? [])
        .filter((l) => l.aksi === "tolak_palsu" && l.kasus_id)
        .map((l) => l.kasus_id),
    ).size;
    const totalKasusDitolak = kasusList.filter(
      (k) => k.level === "ditolak",
    ).length;

    const sampelPublik: ExportKasusRow[] = (publikRows ?? []).map((row) => {
      const level = typeof row.level === "string" ? row.level : "sinyal";
      const isSinyal = level === "sinyal";
      return {
        id: String(row.id),
        level,
        kecamatan: typeof row.kecamatan === "string" ? row.kecamatan : "-",
        // Jaga privasi: nama & kode SPPG disembunyikan pada level sinyal
        sppg_kode: isSinyal
          ? null
          : typeof row.sppg_kode === "string"
            ? row.sppg_kode
            : null,
        sppg_nama: isSinyal
          ? null
          : typeof row.sppg_nama === "string"
            ? row.sppg_nama
            : null,
        jumlah_laporan: Number(row.jumlah_laporan ?? 0),
        jumlah_sekolah_terdampak: Number(row.jumlah_sekolah_terdampak ?? 0),
        jumlah_tanggapan: Number(row.jumlah_tanggapan ?? 0),
        dibuka_at: String(row.dibuka_at ?? ""),
        ditutup_at:
          typeof row.ditutup_at === "string" ? row.ditutup_at : null,
        hasil_akhir:
          typeof row.hasil_akhir === "string" ? row.hasil_akhir : null,
        is_simulasi: Boolean(row.is_simulasi),
      };
    });

    const kecamatanOptions = Array.from(
      new Set(
        sampelPublik
          .map((r) => r.kecamatan)
          .filter((k) => Boolean(k) && k !== "-"),
      ),
    ).sort((a, b) => a.localeCompare(b, "id-ID"));

    return {
      label_sumber: "Data simulasi OmpiCare",
      mode_simulasi_lokal: false,
      ringkasan: {
        laporan_bulan_ini: lapBulanList.length,
        persentase_ditindaklanjuti: persentaseDitindaklanjuti,
        rata_jam_respons: rataJamRespons,
        dapur_slhs_aktif: sppgSlhsAktif,
        total_dapur: totalSppg,
      },
      moderasi: {
        kasus_masuk_menunggu: kasusList.filter((k) => k.level === "masuk")
          .length,
        kasus_diverifikasi: kasusDitindaklanjuti,
        kasus_selesai: kasusList.filter((k) => k.level === "selesai").length,
        kasus_ditolak_total: totalKasusDitolak,
        kasus_ditolak_tidak_cukup_bukti: Math.max(
          0,
          totalKasusDitolak - ditolakPalsuKasus,
        ),
        kasus_ditolak_terindikasi_palsu: ditolakPalsuKasus,
        bukti_disetujui: buktiList.filter((b) => b.moderasi === "disetujui")
          .length,
        bukti_menunggu: buktiList.filter((b) => b.moderasi === "pending")
          .length,
        bukti_ditolak: buktiList.filter((b) => b.moderasi === "ditolak").length,
      },
      kecamatan_options: kecamatanOptions,
      sampel_publik: sampelPublik,
    };
  } catch {
    return buildFallbackTransparansiData();
  }
}
