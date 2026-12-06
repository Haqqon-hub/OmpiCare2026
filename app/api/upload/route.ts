import { type NextRequest } from "next/server";
import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { requestUploadUrlSchema } from "@/lib/validations/auth";
import {
  apiError,
  apiOk,
  apiValidationError,
} from "@/lib/server/api-response";
import { requireRoles } from "@/lib/server/auth-guard";

/**
 * POST /api/upload
 * Menghasilkan Signed Upload URL ke Supabase Storage:
 * - 'bukti-private' untuk pelapor / puskesmas / admin (foto makanan atau bukti medis)
 * - 'tanggapan-sppg' khusus peran 'sppg' atau 'admin' untuk lampiran hak jawab
 */
export async function POST(req: NextRequest) {
  try {
    const authCheck = await requireRoles(
      ["publik", "siswa", "guru", "sekolah", "puskesmas", "sppg", "admin"],
      req
    );
    if (!authCheck.ok) return authCheck.response;
    const { actor } = authCheck;

    const body = await req.json();
    const parsed = requestUploadUrlSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);

    const { bucket, jenis, mime_type, ekstensi } = parsed.data;

    if (bucket === "tanggapan-sppg") {
      if (actor.profile.peran !== "sppg" && actor.profile.peran !== "admin") {
        return apiError(
          "FORBIDDEN_BUCKET",
          "Hanya akun SPPG atau Admin yang dapat mengunggah lampiran hak jawab.",
          403
        );
      }
    }

    if (
      bucket === "bukti-private" &&
      jenis === "foto" &&
      mime_type === "application/pdf"
    ) {
      return apiError(
        "INVALID_FILE_TYPE",
        "Bukti foto makanan harus berupa gambar (JPG, PNG, atau WebP).",
        400
      );
    }

    const folder = new Date().toISOString().slice(0, 10);
    const randomId = crypto.randomUUID();
    const objectPath = `${folder}/${jenis}-${randomId}.${ekstensi}`;

    const admin = createAdminClient();
    const { data, error } = await admin.storage
      .from(bucket)
      .createSignedUploadUrl(objectPath);

    if (error || !data) {
      return apiError(
        "UPLOAD_URL_FAILED",
        "Gagal membuat tautan unggah aman ke penyimpanan.",
        500
      );
    }

    const publicUrl =
      bucket === "tanggapan-sppg"
        ? admin.storage.from(bucket).getPublicUrl(objectPath).data.publicUrl
        : null;

    return apiOk({
      bucket,
      path: data.path,
      token: data.token,
      signed_url: data.signedUrl,
      public_url: publicUrl,
      catatan_privasi:
        bucket === "bukti-private"
          ? "File disimpan privat dan tidak ditampilkan ke publik sebelum lolos moderasi admin."
          : "Lampiran hak jawab dapat dilihat pada detail kasus.",
    });
  } catch {
    return apiError("BAD_REQUEST", "Format permintaan tidak valid.", 400);
  }
}
