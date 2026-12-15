import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { apiError, apiOk } from "@/lib/server/api-response";

/**
 * GET /api/sppg/[id]
 * Profil lengkap dapur SPPG (DESIGN.md §4.6):
 * - Status SLHS, skor kepercayaan + label, badge yang dapat dibuktikan oleh data sistem
 * - Daftar sekolah yang dilayani
 * - Riwayat kasus terverifikasi (level >= waspada / selesai, TIDAK menampilkan kasus masuk/sinyal belum terverifikasi)
 * - Tanggapan hak jawab dapur
 * - Tren laporan 8 minggu terakhir (keluhan terverifikasi vs apresiasi)
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const admin = createAdminClient();

    const { data: sppg, error } = await admin
      .from("sppg")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error || !sppg) {
      return apiError("SPPG_NOT_FOUND", "Profil dapur SPPG tidak ditemukan.", 404);
    }

    const batas90HariIso = new Date(
      Date.now() - 90 * 24 * 3600_000
    ).toISOString();
    const batas56HariMs = Date.now() - 56 * 24 * 3600_000;
    const batas30HariIso = new Date(
      Date.now() - 30 * 24 * 3600_000
    ).toISOString();

    const [
      { data: sekolahDilayani },
      { data: riwayatKasus },
      { data: laporan8Minggu },
      { count: apresiasi30Hari },
    ] = await Promise.all([
      admin
        .from("sekolah")
        .select("id, npsn, nama, jenjang, kecamatan, terverifikasi, is_simulasi")
        .eq("sppg_id", id)
        .order("nama", { ascending: true }),
      admin
        .from("kasus")
        .select(
          "id, level, jumlah_laporan, dibuka_at, ditutup_at, hasil_akhir, ringkasan_tindak_lanjut"
        )
        .eq("sppg_id", id)
        .in("level", ["waspada", "terkonfirmasi", "selesai"])
        .order("dibuka_at", { ascending: false }),
      admin
        .from("laporan")
        .select("tingkat, duplikat, created_at")
        .eq("sppg_id", id)
        .eq("duplikat", false)
        .gte("created_at", new Date(batas56HariMs).toISOString()),
      admin
        .from("laporan")
        .select("id", { count: "exact", head: true })
        .eq("sppg_id", id)
        .eq("tingkat", "apresiasi")
        .eq("duplikat", false)
        .gte("created_at", batas30HariIso),
    ]);

    const kasusPublik = riwayatKasus ?? [];
    const kasusIds = kasusPublik.map((k) => k.id);

    let tanggapanList: Array<Record<string, unknown>> = [];
    if (kasusIds.length > 0) {
      const { data: tanggapanRows } = await admin
        .from("tanggapan_sppg")
        .select("id, kasus_id, isi, lampiran, created_at")
        .in("kasus_id", kasusIds)
        .eq("disembunyikan", false)
        .order("created_at", { ascending: false });
      tanggapanList = tanggapanRows ?? [];
    }

    // Susun badge yang dapat dibuktikan (DESIGN.md §4.6)
    const badges: string[] = [];
    if (sppg.slhs_status === "aktif") {
      badges.push(
        sppg.slhs_berlaku
          ? `SLHS Aktif s.d. ${sppg.slhs_berlaku}`
          : "SLHS Aktif"
      );
    } else if (sppg.slhs_status === "segera_berakhir") {
      badges.push(`SLHS Segera Berakhir (${sppg.slhs_berlaku ?? ""})`.trim());
    }

    const insiden90Hari = kasusPublik.filter(
      (k) =>
        new Date(k.dibuka_at).toISOString() >= batas90HariIso &&
        k.hasil_akhir !== "tidak_terbukti"
    );
    if (insiden90Hari.length === 0) {
      badges.push("Tanpa insiden terverifikasi 90 hari");
    }

    if ((apresiasi30Hari ?? 0) > 0) {
      badges.push(`${apresiasi30Hari} apresiasi 30 hari terakhir`);
    }

    // Susun tren 8 minggu terakhir
    const tren8Minggu = Array.from({ length: 8 }, (_, idx) => {
      const mingguKe = idx + 1;
      const startMs = batas56HariMs + idx * 7 * 24 * 3600_000;
      const endMs = startMs + 7 * 24 * 3600_000;
      const labelMinggu = new Date(startMs).toISOString().slice(5, 10);

      let insiden = 0;
      let apresiasi = 0;
      for (const l of laporan8Minggu ?? []) {
        const t = new Date(l.created_at).getTime();
        if (t >= startMs && t < endMs) {
          if (l.tingkat === "apresiasi") apresiasi += 1;
          else insiden += 1;
        }
      }
      return {
        minggu: `M${mingguKe} (${labelMinggu})`,
        keluhan: insiden,
        apresiasi,
      };
    });

    const kasusAktif = kasusPublik.find(
      (k) =>
        (k.level === "terkonfirmasi" || k.level === "waspada") && !k.ditutup_at
    );

    const skor = sppg.skor_kepercayaan;
    const labelKepercayaan =
      skor >= 80 ? "Baik" : skor >= 60 ? "Cukup" : "Perlu perhatian";

    return apiOk({
      label_data: "Data simulasi OmpiCare",
      sppg: {
        ...sppg,
        label_kepercayaan: labelKepercayaan,
        level_saat_ini: kasusAktif?.level ?? "aman",
        badges,
      },
      sekolah_dilayani: sekolahDilayani ?? [],
      riwayat_kasus: kasusPublik,
      tanggapan_dapur: tanggapanList,
      tren_8_minggu: tren8Minggu,
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Gagal memuat profil dapur SPPG.", 500);
  }
}
