import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { tanggapanSppgSchema } from "@/lib/validations/kasus";
import {
  apiError,
  apiOk,
  apiValidationError,
} from "@/lib/server/api-response";
import { requireRoles } from "@/lib/server/auth-guard";
import { sanitizeCatatanPII } from "@/lib/server/domain-rules";
import { rekalkulasiTrustScoreSppg } from "@/lib/server/kasus-service";

/**
 * POST /api/kasus/[id]/tanggapan
 * Menyimpan Hak Jawab dapur SPPG (TRUST_AND_SAFETY.md §7 & §12):
 * - Hanya akun SPPG pemilik dapur pada kasus tersebut yang boleh mengirim.
 * - Kasus harus berada pada level >= 'sinyal' (bukan 'masuk' atau 'ditolak').
 * - Maksimal 5 tanggapan per kasus.
 * - Tanggapan tidak dapat mengubah level kasus secara langsung, namun memperbarui komponen responsivitas skor kepercayaan.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireRoles(["sppg"], req);
    if (!authCheck.ok) return authCheck.response;
    const { actor } = authCheck;
    const { id: kasusId } = await context.params;

    const body = await req.json();
    const parsed = tanggapanSppgSchema.safeParse(body);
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

    if (actor.profile.sppg_id !== kasus.sppg_id) {
      return apiError(
        "FORBIDDEN_SPPG",
        "Bapak/Ibu hanya dapat mengirim hak jawab untuk kasus dapur SPPG sendiri.",
        403
      );
    }

    if (kasus.level === "masuk" || kasus.level === "ditolak") {
      return apiError(
        "INVALID_CASE_LEVEL",
        "Hak jawab hanya dapat dikirim untuk kasus berstatus Sinyal atau lebih tinggi.",
        400
      );
    }

    // Rate limit: maksimal 5 tanggapan per kasus (TRUST_AND_SAFETY.md §12)
    const { count } = await admin
      .from("tanggapan_sppg")
      .select("id", { count: "exact", head: true })
      .eq("kasus_id", kasusId);

    if ((count ?? 0) >= 5) {
      return apiError(
        "MAX_RESPONSES_REACHED",
        "Batas maksimal hak jawab untuk kasus ini telah tercapai (maksimal 5 tanggapan per kasus).",
        429
      );
    }

    const isiBersih = sanitizeCatatanPII(parsed.data.isi) ?? parsed.data.isi;

    const { data: created, error } = await admin
      .from("tanggapan_sppg")
      .insert({
        kasus_id: kasusId,
        oleh: actor.userId,
        isi: isiBersih,
        lampiran: parsed.data.lampiran,
        disembunyikan: false,
      })
      .select("id, kasus_id, isi, lampiran, created_at")
      .single();

    if (error || !created) {
      return apiError("DB_ERROR", "Gagal menyimpan hak jawab SPPG.", 500);
    }

    await admin.from("status_log").insert({
      kasus_id: kasusId,
      aktor_id: actor.userId,
      aktor_peran: "sppg",
      aksi: "hak_jawab",
      dari: kasus.level,
      ke: kasus.level,
      alasan: "Pihak dapur SPPG mengirimkan tanggapan hak jawab.",
    });

    const trustBaru = await rekalkulasiTrustScoreSppg(kasus.sppg_id);

    return apiOk(
      {
        tanggapan: created,
        skor_kepercayaan_sppg: trustBaru.skor,
        pesan: "Hak jawab dapur berhasil dikirim dan ditampilkan pada kasus.",
      },
      201
    );
  } catch {
    return apiError("INTERNAL_ERROR", "Gagal mengirim hak jawab.", 500);
  }
}
