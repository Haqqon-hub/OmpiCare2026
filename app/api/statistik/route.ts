import { createAdminClient } from "@/lib/supabase/admin";
import { apiError, apiOk } from "@/lib/server/api-response";

/**
 * GET /api/statistik
 * Menyediakan metrik agregat untuk Bento Grid Beranda (DESIGN.md §4.2)
 * serta Halaman Transparansi Moderasi (/transparansi, TRUST_AND_SAFETY.md §8).
 * Tidak mengandung data pribadi pelapor sama sekali.
 */
export async function GET() {
  try {
    const admin = createAdminClient();
    const now = new Date();
    const awalBulanIso = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
    ).toISOString();

    const [
      { data: sppgRows },
      { data: semuaKasus },
      { data: laporanBulanIni },
      { data: apresiasiTerbaru },
      { data: buktiStats },
      { data: tolakLogs },
    ] = await Promise.all([
      admin.from("sppg").select("id, slhs_status"),
      admin
        .from("kasus")
        .select("id, sppg_id, level, dibuka_at, ditutup_at, hasil_akhir"),
      admin
        .from("laporan")
        .select("id, tingkat, duplikat, created_at")
        .gte("created_at", awalBulanIso),
      admin
        .from("laporan")
        .select(
          "id, catatan, created_at, kategori, sekolah:sekolah_id (kecamatan)"
        )
        .eq("tingkat", "apresiasi")
        .eq("duplikat", false)
        .not("catatan", "is", null)
        .order("created_at", { ascending: false })
        .limit(5),
      admin.from("laporan_bukti").select("id, moderasi"),
      admin
        .from("status_log")
        .select("aksi, kasus_id, created_at")
        .in("aksi", ["tolak", "tolak_palsu", "naik_level"]),
    ]);

    const sppgList = sppgRows ?? [];
    const kasusList = semuaKasus ?? [];
    const lapBulanList = laporanBulanIni ?? [];

    const totalSppg = sppgList.length;
    const sppgSlhsAktif = sppgList.filter(
      (s) => s.slhs_status === "aktif"
    ).length;

    const kasusValid = kasusList.filter((k) => k.level !== "ditolak");
    const kasusDitindaklanjuti = kasusValid.filter((k) =>
      ["waspada", "terkonfirmasi", "selesai"].includes(k.level)
    ).length;
    const persentaseDitindaklanjuti =
      kasusValid.length > 0
        ? Math.round((kasusDitindaklanjuti / kasusValid.length) * 100)
        : 100;

    // Hitung rata-rata waktu respons admin/verifikasi (dari dibuka_at ke naik_level pertama atau ditutup_at)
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
          (respMs - new Date(k.dibuka_at).getTime()) / 3600_000
        );
        sumJamRespons += diffJam;
        countRespons += 1;
      }
    }
    const rataJamRespons =
      countRespons > 0 ? Math.round((sumJamRespons / countRespons) * 10) / 10 : 4;

    // Status hari ini
    const activeVerifiedSppg = new Set(
      kasusList
        .filter(
          (k) =>
            (k.level === "waspada" || k.level === "terkonfirmasi") &&
            !k.ditutup_at
        )
        .map((k) => k.sppg_id)
    );

    const statusHariIni = {
      aman: Math.max(0, totalSppg - activeVerifiedSppg.size),
      sinyal: kasusList.filter((k) => k.level === "sinyal" && !k.ditutup_at)
        .length,
      waspada: kasusList.filter((k) => k.level === "waspada" && !k.ditutup_at)
        .length,
      terkonfirmasi: kasusList.filter(
        (k) => k.level === "terkonfirmasi" && !k.ditutup_at
      ).length,
      selesai: kasusList.filter((k) => k.level === "selesai").length,
    };

    // Transparansi Moderasi
    const buktiList = buktiStats ?? [];
    const ditolakPalsuKasus = new Set(
      (tolakLogs ?? [])
        .filter((l) => l.aksi === "tolak_palsu" && l.kasus_id)
        .map((l) => l.kasus_id)
    ).size;
    const totalKasusDitolak = kasusList.filter(
      (k) => k.level === "ditolak"
    ).length;

    return apiOk({
      label_sumber: "Data simulasi OmpiCare",
      bento: {
        laporan_bulan_ini: lapBulanList.length,
        persentase_ditindaklanjuti: persentaseDitindaklanjuti,
        rata_jam_respons: rataJamRespons,
        dapur_slhs_aktif: sppgSlhsAktif,
        total_dapur: totalSppg,
        status_hari_ini: statusHariIni,
        apresiasi_terbaru: (apresiasiTerbaru ?? []).map((a) => ({
          id: a.id,
          kutipan: a.catatan,
          kategori: a.kategori,
          kecamatan:
            (a.sekolah as unknown as { kecamatan: string } | null)?.kecamatan ??
            null,
          waktu: a.created_at,
        })),
      },
      transparansi_moderasi: {
        kasus_masuk_menunggu: kasusList.filter((k) => k.level === "masuk")
          .length,
        kasus_diverifikasi: kasusDitindaklanjuti,
        kasus_selesai: statusHariIni.selesai,
        kasus_ditolak_total: totalKasusDitolak,
        kasus_ditolak_tidak_cukup_bukti: Math.max(
          0,
          totalKasusDitolak - ditolakPalsuKasus
        ),
        kasus_ditolak_terindikasi_palsu: ditolakPalsuKasus,
        bukti_disetujui: buktiList.filter((b) => b.moderasi === "disetujui")
          .length,
        bukti_menunggu: buktiList.filter((b) => b.moderasi === "pending")
          .length,
        bukti_ditolak: buktiList.filter((b) => b.moderasi === "ditolak").length,
      },
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Gagal memuat statistik transparansi.", 500);
  }
}
