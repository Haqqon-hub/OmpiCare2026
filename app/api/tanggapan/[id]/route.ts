import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { moderasiTanggapanSchema } from "@/lib/validations/kasus";
import {
  apiError,
  apiOk,
  apiValidationError,
} from "@/lib/server/api-response";
import { requireRoles } from "@/lib/server/auth-guard";

/**
 * PATCH /api/tanggapan/[id]
 * Khusus Admin: menyembunyikan atau memulihkan tanggapan SPPG yang melanggar aturan
 * (mis. mengandung data pribadi atau ujaran kebencian), tercatat permanen di status_log.
 */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireRoles(["admin"], req);
    if (!authCheck.ok) return authCheck.response;
    const { actor } = authCheck;
    const { id } = await context.params;

    const body = await req.json();
    const parsed = moderasiTanggapanSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);

    const admin = createAdminClient();
    const { data: tanggapan } = await admin
      .from("tanggapan_sppg")
      .select("id, kasus_id, disembunyikan")
      .eq("id", id)
      .maybeSingle();

    if (!tanggapan) {
      return apiError("NOT_FOUND", "Tanggapan SPPG tidak ditemukan.", 404);
    }

    const { error } = await admin
      .from("tanggapan_sppg")
      .update({
        disembunyikan: parsed.data.disembunyikan,
        alasan_sembunyi: parsed.data.disembunyikan ? parsed.data.alasan : null,
      })
      .eq("id", id);

    if (error) {
      return apiError("DB_ERROR", "Gagal memperbarui status tanggapan.", 500);
    }

    await admin.from("status_log").insert({
      kasus_id: tanggapan.kasus_id,
      aktor_id: actor.userId,
      aktor_peran: "admin",
      aksi: parsed.data.disembunyikan
        ? "sembunyikan_tanggapan"
        : "tampilkan_tanggapan",
      dari: String(tanggapan.disembunyikan),
      ke: String(parsed.data.disembunyikan),
      alasan: parsed.data.alasan,
    });

    return apiOk({
      id,
      disembunyikan: parsed.data.disembunyikan,
      pesan: "Status moderasi tanggapan SPPG berhasil diperbarui.",
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Terjadi kesalahan pada server.", 500);
  }
}
