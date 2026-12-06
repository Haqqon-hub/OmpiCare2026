import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { konfirmasiKasusSchema } from "@/lib/validations/kasus";
import {
  apiError,
  apiOk,
  apiValidationError,
} from "@/lib/server/api-response";
import { requireRoles } from "@/lib/server/auth-guard";
import { sanitizeCatatanPII } from "@/lib/server/domain-rules";

/**
 * POST /api/kasus/[id]/konfirmasi
 * Mencatat konfirmasi pihak terverifikasi (guru, sekolah, puskesmas).
 * Guru/sekolah hanya boleh mengonfirmasi kasus pada dapur SPPG yang melayani sekolahnya.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireRoles(["guru", "sekolah", "puskesmas"], req);
    if (!authCheck.ok) return authCheck.response;
    const { actor } = authCheck;
    const { id: kasusId } = await context.params;

    const body = await req.json().catch(() => ({}));
    const parsed = konfirmasiKasusSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);

    const admin = createAdminClient();
    const { data: kasus } = await admin
      .from("kasus")
      .select("id, sppg_id, level")
      .eq("id", kasusId)
      .maybeSingle();

    if (!kasus) {
      return apiError("KASUS_NOT_FOUND", "Kasus tidak ditemukan.", 404);
    }

    if (kasus.level === "ditolak" || kasus.level === "selesai") {
      return apiError(
        "KASUS_CLOSED",
        "Kasus yang sudah ditutup atau ditolak tidak dapat dikonfirmasi lagi.",
        400
      );
    }

    // Validasi bahwa guru/sekolah memang dilayani oleh SPPG kasus ini
    if (actor.profile.peran === "guru" || actor.profile.peran === "sekolah") {
      if (!actor.profile.sekolah_id) {
        return apiError(
          "SEKOLAH_NOT_LINKED",
          "Akun belum terhubung dengan sekolah terverifikasi.",
          403
        );
      }

      const { data: sekolah } = await admin
        .from("sekolah")
        .select("id, sppg_id, terverifikasi")
        .eq("id", actor.profile.sekolah_id)
        .maybeSingle();

      if (!sekolah || sekolah.sppg_id !== kasus.sppg_id) {
        return apiError(
          "FORBIDDEN_SPPG",
          "Sekolah Bapak/Ibu tidak dilayani oleh dapur SPPG pada kasus ini.",
          403
        );
      }
    }

    const catatanBersih = sanitizeCatatanPII(parsed.data.catatan);

    const { data: inserted, error: insErr } = await admin
      .from("konfirmasi")
      .insert({
        kasus_id: kasusId,
        oleh: actor.userId,
        peran: actor.profile.peran,
        catatan: catatanBersih,
      })
      .select("id, kasus_id, peran, catatan, created_at")
      .maybeSingle();

    if (insErr) {
      if (insErr.code === "23505") {
        return apiError(
          "ALREADY_CONFIRMED",
          "Bapak/Ibu sudah mengirim konfirmasi untuk kasus ini sebelumnya.",
          409
        );
      }
      return apiError("DB_ERROR", "Gagal menyimpan konfirmasi.", 500);
    }

    await admin
      .from("kasus")
      .update({ menunggu_admin: true })
      .eq("id", kasusId);

    await admin.from("status_log").insert({
      kasus_id: kasusId,
      aktor_id: actor.userId,
      aktor_peran: actor.profile.peran,
      aksi: "konfirmasi",
      dari: kasus.level,
      ke: kasus.level,
      alasan:
        catatanBersih ??
        `Kasus dikonfirmasi oleh pihak terverifikasi (${actor.profile.peran}). Menunggu persetujuan admin untuk naik ke Waspada.`,
    });

    return apiOk(
      {
        konfirmasi: inserted,
        menunggu_admin: true,
        pesan:
          "Konfirmasi berhasil dicatat. Kasus kini menunggu persetujuan admin untuk dinaikkan ke status Waspada.",
      },
      201
    );
  } catch {
    return apiError("INTERNAL_ERROR", "Gagal memproses konfirmasi.", 500);
  }
}
