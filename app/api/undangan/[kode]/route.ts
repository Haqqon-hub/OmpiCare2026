import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cabutUndanganSchema } from "@/lib/validations/undangan";
import {
  apiError,
  apiOk,
  apiValidationError,
} from "@/lib/server/api-response";
import { requireRoles } from "@/lib/server/auth-guard";
import { hashIpFromRequest } from "@/lib/server/hash";
import { checkRateLimit } from "@/lib/server/rate-limit";

/**
 * GET /api/undangan/[kode] — Validasi publik apakah kode undangan valid, kedaluwarsa, penuh, atau dicabut.
 * PATCH /api/undangan/[kode] — Cabut kode undangan oleh sekolah pembuat atau admin.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ kode: string }> }
) {
  try {
    const ipHash = hashIpFromRequest(req);
    const rlIp = await checkRateLimit(`undangan:cek:ip:${ipHash}`, 30, 3600_000);
    if (!rlIp.allowed) {
      return apiError(
        "RATE_LIMITED",
        `Terlalu banyak pemeriksaan kode undangan dari jaringan ini. Coba lagi dalam ${rlIp.retryAfterSeconds} detik.`,
        429
      );
    }

    const { kode } = await context.params;
    const kodeUpper = decodeURIComponent(kode).trim().toUpperCase();

    const admin = createAdminClient();
    const { data: undangan } = await admin
      .from("undangan")
      .select(
        "kode, peran, kelas, maks_pakai, dipakai, berlaku_sampai, dicabut, sekolah:sekolah_id (id, nama, jenjang, kecamatan)"
      )
      .eq("kode", kodeUpper)
      .maybeSingle();

    if (!undangan) {
      return apiError(
        "INVITE_NOT_FOUND",
        "Kode undangan tidak ditemukan.",
        404
      );
    }

    if (undangan.dicabut) {
      return apiError(
        "INVITE_REVOKED",
        "Kode undangan ini telah dicabut oleh pihak sekolah.",
        410
      );
    }

    if (new Date(undangan.berlaku_sampai).getTime() <= Date.now()) {
      return apiError(
        "INVITE_EXPIRED",
        "Masa berlaku kode undangan ini sudah berakhir.",
        410
      );
    }

    if (undangan.dipakai >= undangan.maks_pakai) {
      return apiError(
        "INVITE_MAXED_OUT",
        "Batas penggunaan kode undangan ini telah habis.",
        410
      );
    }

    return apiOk({
      valid: true,
      undangan: {
        kode: undangan.kode,
        peran: undangan.peran,
        kelas: undangan.kelas,
        sisa_kuota: undangan.maks_pakai - undangan.dipakai,
        berlaku_sampai: undangan.berlaku_sampai,
        sekolah: undangan.sekolah,
      },
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Gagal memeriksa kode undangan.", 500);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ kode: string }> }
) {
  try {
    const authCheck = await requireRoles(["sekolah", "admin"], req);
    if (!authCheck.ok) return authCheck.response;
    const { actor } = authCheck;
    const { kode } = await context.params;
    const kodeUpper = decodeURIComponent(kode).trim().toUpperCase();

    const body = await req.json().catch(() => ({ dicabut: true }));
    const parsed = cabutUndanganSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);

    const admin = createAdminClient();
    const { data: undangan } = await admin
      .from("undangan")
      .select("kode, sekolah_id")
      .eq("kode", kodeUpper)
      .maybeSingle();

    if (!undangan) {
      return apiError("INVITE_NOT_FOUND", "Kode undangan tidak ditemukan.", 404);
    }

    if (
      actor.profile.peran === "sekolah" &&
      actor.profile.sekolah_id !== undangan.sekolah_id
    ) {
      return apiError(
        "FORBIDDEN",
        "Tidak dapat mengubah kode undangan milik sekolah lain.",
        403
      );
    }

    const { error } = await admin
      .from("undangan")
      .update({ dicabut: parsed.data.dicabut })
      .eq("kode", kodeUpper);

    if (error) {
      return apiError("DB_ERROR", "Gagal memperbarui status kode undangan.", 500);
    }

    return apiOk({
      kode: kodeUpper,
      dicabut: parsed.data.dicabut,
      pesan: parsed.data.dicabut
        ? "Kode undangan berhasil dicabut."
        : "Kode undangan diaktifkan kembali.",
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Terjadi kesalahan pada server.", 500);
  }
}
