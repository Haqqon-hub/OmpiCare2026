import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { apiError, apiOk } from "@/lib/server/api-response";
import { requireRoles } from "@/lib/server/auth-guard";

/**
 * POST /api/peringatan/[id]/diperiksa
 * Menandai bahwa pihak sekolah/guru telah memeriksa kondisi makanan sebelum dibagikan.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireRoles(["sekolah", "guru"], req);
    if (!authCheck.ok) return authCheck.response;
    const { actor } = authCheck;
    const { id } = await context.params;

    const admin = createAdminClient();
    const { data: peringatan } = await admin
      .from("peringatan")
      .select("id, kasus_id, sekolah_id, diperiksa_at")
      .eq("id", id)
      .maybeSingle();

    if (!peringatan) {
      return apiError("NOT_FOUND", "Data peringatan tidak ditemukan.", 404);
    }

    if (peringatan.sekolah_id !== actor.profile.sekolah_id) {
      return apiError(
        "FORBIDDEN_SCHOOL",
        "Peringatan ini ditujukan untuk sekolah lain.",
        403
      );
    }

    const nowIso = new Date().toISOString();
    const { error } = await admin
      .from("peringatan")
      .update({
        diperiksa_at: nowIso,
        diperiksa_oleh: actor.userId,
      })
      .eq("id", id);

    if (error) {
      return apiError("DB_ERROR", "Gagal menandai status pemeriksaan.", 500);
    }

    await admin.from("status_log").insert({
      kasus_id: peringatan.kasus_id,
      aktor_id: actor.userId,
      aktor_peran: actor.profile.peran,
      aksi: "peringatan_diperiksa",
      dari: "belum_diperiksa",
      ke: "sudah_diperiksa",
      alasan: "Pihak sekolah menandai menu hari ini telah diperiksa.",
    });

    return apiOk({
      id,
      diperiksa_at: nowIso,
      pesan: "Terima kasih, status pemeriksaan menu telah tercatat.",
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Gagal memperbarui peringatan.", 500);
  }
}
