import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { apiError, apiOk } from "@/lib/server/api-response";
import { requireRoles } from "@/lib/server/auth-guard";

/**
 * GET /api/peringatan
 * Mengambil daftar peringatan antar-sekolah khusus untuk sekolah dari guru/operator yang login
 * (atau seluruh peringatan untuk admin). Sekolah lain yang tidak terkait TIDAK dapat melihatnya.
 */
export async function GET(req: NextRequest) {
  try {
    const authCheck = await requireRoles(["sekolah", "guru", "admin"], req);
    if (!authCheck.ok) return authCheck.response;
    const { actor } = authCheck;

    const admin = createAdminClient();
    let query = admin
      .from("peringatan")
      .select(
        "id, kasus_id, sekolah_id, dikirim_at, diperiksa_at, sekolah:sekolah_id (id, nama, kecamatan), kasus:kasus_id (id, level, jumlah_laporan, dibuka_at)"
      )
      .order("dikirim_at", { ascending: false });

    if (actor.profile.peran !== "admin") {
      if (!actor.profile.sekolah_id) {
        return apiOk({ data: [] });
      }
      query = query.eq("sekolah_id", actor.profile.sekolah_id);
    }

    const { data, error } = await query;
    if (error) {
      return apiError("DB_ERROR", "Gagal memuat daftar peringatan.", 500);
    }

    return apiOk({
      label_data: "Data simulasi OmpiCare",
      pesan_standar:
        "Ada laporan gejala dari sekolah lain yang dilayani dapur yang sama. Periksa kondisi makanan (bau, warna, suhu) sebelum dibagikan.",
      data: data ?? [],
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Terjadi kesalahan pada server.", 500);
  }
}
