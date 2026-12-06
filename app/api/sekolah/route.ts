import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { apiError, apiOk } from "@/lib/server/api-response";
import { hitungJarakKm } from "@/lib/server/domain-rules";

/**
 * GET /api/sekolah
 * Pencarian & direktori sekolah untuk Langkah 1 Form Lapor & "Cek dapur sekolahku".
 * Mendukung query ?q=..., ?kecamatan=..., ?lat=...&lng=...
 * Sesuai DESIGN.md §4.4, endpoint ini menyediakan sppg_id untuk navigasi profil dapur,
 * namun memberi label aman sesuai status verifikasi dapur.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() ?? "";
    const kecamatan = searchParams.get("kecamatan")?.trim() ?? "";
    const latStr = searchParams.get("lat");
    const lngStr = searchParams.get("lng");
    const limit = Math.min(
      50,
      Math.max(1, Number(searchParams.get("limit") ?? "30") || 30)
    );

    const admin = createAdminClient();
    let query = admin
      .from("sekolah")
      .select(
        "id, npsn, nama, jenjang, alamat, kecamatan, lat, lng, sppg_id, terverifikasi, is_simulasi, sppg:sppg_id (id, kode, nama, slhs_status, skor_kepercayaan)"
      )
      .order("nama", { ascending: true })
      .limit(limit);

    if (q.length > 0) {
      const safeQ = q.replace(/[%_]/g, "");
      query = query.or(
        `nama.ilike.%${safeQ}%,npsn.ilike.%${safeQ}%,kecamatan.ilike.%${safeQ}%`
      );
    }

    if (kecamatan.length > 0) {
      query = query.eq("kecamatan", kecamatan);
    }

    const { data, error } = await query;
    if (error) {
      return apiError("DB_ERROR", "Gagal memuat daftar sekolah.", 500);
    }

    const userLat = latStr !== null ? Number(latStr) : NaN;
    const userLng = lngStr !== null ? Number(lngStr) : NaN;
    const hasCoords = !Number.isNaN(userLat) && !Number.isNaN(userLng);

    const items = (data ?? []).map((row) => {
      const jarak_km = hasCoords
        ? hitungJarakKm(userLat, userLng, row.lat, row.lng)
        : null;
      return {
        id: row.id,
        npsn: row.npsn,
        nama: row.nama,
        jenjang: row.jenjang,
        alamat: row.alamat,
        kecamatan: row.kecamatan,
        lat: row.lat,
        lng: row.lng,
        terverifikasi: row.terverifikasi,
        is_simulasi: row.is_simulasi,
        jarak_km,
        sppg_id: row.sppg_id,
        sppg_ringkas: row.sppg
          ? {
              id: (row.sppg as unknown as { id: string }).id,
              kode: (row.sppg as unknown as { kode: string }).kode,
              nama: (row.sppg as unknown as { nama: string }).nama,
              slhs_status: (row.sppg as unknown as { slhs_status: string })
                .slhs_status,
              skor_kepercayaan: (
                row.sppg as unknown as { skor_kepercayaan: number }
              ).skor_kepercayaan,
            }
          : null,
      };
    });

    if (hasCoords) {
      items.sort((a, b) => (a.jarak_km ?? 9999) - (b.jarak_km ?? 9999));
    }

    return apiOk({
      label_data: "Data simulasi OmpiCare",
      data: items,
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Terjadi kesalahan pada server.", 500);
  }
}
