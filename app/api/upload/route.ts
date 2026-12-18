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
import { hashIpFromRequest } from "@/lib/server/hash";
import { checkRateLimit } from "@/lib/server/rate-limit";

const MIME_TO_EXTS: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "application/pdf": ["pdf"],
};

/**
 * POST /api/upload
 * Menghasilkan Signed Upload URL ke Supabase Storage:
 * - 'bukti-private' untuk pelapor / puskesmas / admin (foto makanan atau bukti medis)
 * - 'tanggapan-sppg' khusus peran 'sppg' atau 'admin' untuk lampiran hak jawab
 * Path objek diawali `${actor.userId}/` agar kepemilikan bukti dapat diverifikasi di /api/laporan (A4).
 */
export async function POST(req: NextRequest) {
  try {
    const authCheck = await requireRoles(
      ["publik", "siswa", "guru", "sekolah", "puskesmas", "sppg", "admin"],
      req
    );
    if (!authCheck.ok) return authCheck.response;
    const { actor } = authCheck;

    const ipHash = hashIpFromRequest(req);
    const [rlIp, rlUser] = await Promise.all([
      checkRateLimit(`upload:ip:${ipHash}`, 30, 3600_000),
      checkRateLimit(`upload:user:${actor.userId}`, 20, 3600_000),
    ]);
    if (!rlIp.allowed || !rlUser.allowed) {
      const retryAfter = Math.max(
        rlIp.allowed ? 0 : rlIp.retryAfterSeconds,
        rlUser.allowed ? 0 : rlUser.retryAfterSeconds
      );
      return apiError(
        "RATE_LIMITED",
        `Terlalu banyak permintaan unggah file. Coba lagi dalam ${retryAfter} detik.`,
        429
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError("BAD_REQUEST", "Format permintaan tidak valid.", 400);
    }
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

    const allowedExts = MIME_TO_EXTS[mime_type] ?? [];
    if (!allowedExts.includes(ekstensi)) {
      return apiError(
        "INVALID_FILE_TYPE",
        "Ekstensi file tidak sesuai dengan tipe MIME yang dikirim.",
        400
      );
    }

    if (
      bucket === "bukti-private" &&
      jenis === "foto" &&
      (mime_type === "application/pdf" || ekstensi === "pdf")
    ) {
      return apiError(
        "INVALID_FILE_TYPE",
        "Bukti foto makanan harus berupa gambar (JPG, PNG, atau WebP).",
        400
      );
    }

    const folder = new Date().toISOString().slice(0, 10);
    const randomId = crypto.randomUUID();
    const objectPath = `${actor.userId}/${folder}/${jenis}-${randomId}.${ekstensi}`;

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
    return apiError(
      "INTERNAL_ERROR",
      "Terjadi kesalahan pada layanan unggah server.",
      500
    );
  }
}
