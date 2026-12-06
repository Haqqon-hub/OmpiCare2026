import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { apiError, apiOk } from "@/lib/server/api-response";

// Titik tengah kecamatan referensi (supaya level Sinyal memakai titik tengah kecamatan, BUKAN koordinat dapur)
const KECAMATAN_CENTROID_FALLBACK: Record<string, { lat: number; lng: number }> = {
  Tembalang: { lat: -7.0545, lng: 110.4385 },
  Banyumanik: { lat: -7.0665, lng: 110.4195 },
  Pedurungan: { lat: -7.0075, lng: 110.4615 },
  Candisari: { lat: -7.0215, lng: 110.4255 },
  "Semarang Tengah": { lat: -6.9845, lng: 110.4155 },
  Ngaliyan: { lat: -7.0015, lng: 110.3495 },
};

/**
 * GET /api/peta
 * Menyediakan marker peta pemantauan sesuai aturan visibilitas (DATABASE.md §5 & DESIGN.md §3B, §4.3):
 * - Level 'sinyal': tampil di titik tengah kecamatan sebagai area/sinyal TANPA sppg_id & TANPA sppg_nama.
 * - Level 'waspada' & 'terkonfirmasi': tampil pada koordinat dapur beserta nama dapur & ringkasan kasus.
 * - Dapur tanpa kasus terverifikasi aktif tampil sebagai marker 'aman'.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const filterLevel = searchParams.get("level")?.trim().toLowerCase() ?? "semua";

    const admin = createAdminClient();

    const [{ data: sppgList, error: sppgErr }, { data: sekolahList }, { data: kasusAktif, error: kasErr }] =
      await Promise.all([
        admin
          .from("sppg")
          .select(
            "id, kode, nama, kecamatan, lat, lng, slhs_status, skor_kepercayaan, is_simulasi"
          )
          .order("nama", { ascending: true }),
        admin.from("sekolah").select("id, kecamatan, lat, lng, sppg_id"),
        admin
          .from("kasus")
          .select("id, sppg_id, level, jumlah_laporan, dibuka_at")
          .in("level", ["sinyal", "waspada", "terkonfirmasi"])
          .is("ditutup_at", null)
          .order("dibuka_at", { ascending: false }),
      ]);

    if (sppgErr || kasErr) {
      return apiError("DB_ERROR", "Gagal memuat data peta pemantauan.", 500);
    }

    // Hitung jumlah sekolah per SPPG & titik tengah kecamatan dari sekolah
    const sekolahCountBySppg = new Map<string, number>();
    const sekolahCoordsByKec = new Map<string, Array<{ lat: number; lng: number }>>();

    for (const s of sekolahList ?? []) {
      if (s.sppg_id) {
        sekolahCountBySppg.set(
          s.sppg_id,
          (sekolahCountBySppg.get(s.sppg_id) ?? 0) + 1
        );
      }
      const arr = sekolahCoordsByKec.get(s.kecamatan) ?? [];
      arr.push({ lat: s.lat, lng: s.lng });
      sekolahCoordsByKec.set(s.kecamatan, arr);
    }

    const sppgById = new Map((sppgList ?? []).map((d) => [d.id, d]));

    // Petakan kasus terverifikasi tertinggi ('terkonfirmasi' > 'waspada') per SPPG
    const verifiedCaseBySppg = new Map<
      string,
      { id: string; level: "waspada" | "terkonfirmasi"; jumlah_laporan: number; dibuka_at: string }
    >();
    const sinyalMarkers: Array<Record<string, unknown>> = [];

    for (const k of kasusAktif ?? []) {
      if (k.level === "sinyal") {
        const dapur = sppgById.get(k.sppg_id);
        const kec = dapur?.kecamatan ?? "Tidak diketahui";
        const kecCoords = sekolahCoordsByKec.get(kec);
        let centroid = KECAMATAN_CENTROID_FALLBACK[kec];
        if (!centroid && kecCoords && kecCoords.length > 0) {
          const sumLat = kecCoords.reduce((acc, c) => acc + c.lat, 0);
          const sumLng = kecCoords.reduce((acc, c) => acc + c.lng, 0);
          centroid = {
            lat: Number((sumLat / kecCoords.length).toFixed(5)),
            lng: Number((sumLng / kecCoords.length).toFixed(5)),
          };
        }
        if (!centroid) {
          centroid = { lat: -7.02, lng: 110.42 };
        }

        sinyalMarkers.push({
          marker_id: `sinyal-${k.id}`,
          jenis_marker: "area_kecamatan",
          bentuk_penanda: "belah_ketupat",
          level: "sinyal",
          label_status: "Sedang dicek",
          kasus_id: k.id,
          kecamatan: kec,
          sppg_id: null,
          sppg_nama: null,
          jumlah_laporan: k.jumlah_laporan,
          dibuka_at: k.dibuka_at,
          lat: centroid.lat,
          lng: centroid.lng,
          is_simulasi: true,
        });
      } else if (k.level === "waspada" || k.level === "terkonfirmasi") {
        const existing = verifiedCaseBySppg.get(k.sppg_id);
        if (
          !existing ||
          (k.level === "terkonfirmasi" && existing.level !== "terkonfirmasi")
        ) {
          verifiedCaseBySppg.set(k.sppg_id, {
            id: k.id,
            level: k.level,
            jumlah_laporan: k.jumlah_laporan,
            dibuka_at: k.dibuka_at,
          });
        }
      }
    }

    const dapurMarkers = (sppgList ?? []).map((d) => {
      const vKasus = verifiedCaseBySppg.get(d.id);
      const level = vKasus ? vKasus.level : "aman";
      const bentuk =
        level === "terkonfirmasi"
          ? "segi_delapan"
          : level === "waspada"
          ? "segitiga"
          : "lingkaran";
      const labelStatus =
        level === "terkonfirmasi"
          ? "Terkonfirmasi lab"
          : level === "waspada"
          ? "Waspada"
          : "Aman";

      return {
        marker_id: `sppg-${d.id}`,
        jenis_marker: "dapur_sppg",
        bentuk_penanda: bentuk,
        level,
        label_status: labelStatus,
        kasus_id: vKasus?.id ?? null,
        kecamatan: d.kecamatan,
        sppg_id: d.id,
        sppg_kode: d.kode,
        sppg_nama: d.nama,
        slhs_status: d.slhs_status,
        skor_kepercayaan: d.skor_kepercayaan,
        jumlah_sekolah: sekolahCountBySppg.get(d.id) ?? 0,
        jumlah_laporan_kasus: vKasus?.jumlah_laporan ?? 0,
        lat: d.lat,
        lng: d.lng,
        is_simulasi: d.is_simulasi,
      };
    });

    let markers: Array<Record<string, unknown>> = [
      ...dapurMarkers,
      ...sinyalMarkers,
    ];
    if (
      filterLevel !== "semua" &&
      ["aman", "sinyal", "waspada", "terkonfirmasi"].includes(filterLevel)
    ) {
      markers = markers.filter((m) => m.level === filterLevel);
    }

    const ringkasan = {
      aman: dapurMarkers.filter((m) => m.level === "aman").length,
      sinyal: sinyalMarkers.length,
      waspada: dapurMarkers.filter((m) => m.level === "waspada").length,
      terkonfirmasi: dapurMarkers.filter((m) => m.level === "terkonfirmasi")
        .length,
    };

    return apiOk({
      label_data: "Data simulasi OmpiCare",
      ringkasan,
      markers,
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Terjadi kesalahan pada server.", 500);
  }
}
