import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { moderasiBuktiSchema } from "@/lib/validations/kasus";
import {
  apiError,
  apiOk,
  apiValidationError,
} from "@/lib/server/api-response";
import { requireRoles } from "@/lib/server/auth-guard";

/**
 * Menghapus segmen APP1 (EXIF/XMP metadata lokasi GPS & perangkat) dari buffer JPEG
 * sebelum foto dipublikasikan ke bucket 'bukti-public' (TRUST_AND_SAFETY.md §10).
 */
function stripJpegExif(buf: Buffer): Buffer {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) {
    return buf;
  }
  const chunks: Buffer[] = [buf.subarray(0, 2)];
  let offset = 2;
  while (offset + 4 <= buf.length && buf[offset] === 0xff) {
    const marker = buf[offset + 1];
    // Start of Scan (SOS) atau End of Image (EOI) -> sisa data adalah piksel murni
    if (marker === 0xda || marker === 0xd9) {
      chunks.push(buf.subarray(offset));
      return Buffer.concat(chunks);
    }
    const segLen = buf.readUInt16BE(offset + 2);
    if (segLen < 2 || offset + 2 + segLen > buf.length) {
      chunks.push(buf.subarray(offset));
      return Buffer.concat(chunks);
    }
    // Buang APP1..APP15 (0xE1..0xEF) & Comment (0xFE) yang membawa EXIF/GPS/XMP
    const isMetadataSegment =
      (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!isMetadataSegment) {
      chunks.push(buf.subarray(offset, offset + 2 + segLen));
    }
    offset += 2 + segLen;
  }
  chunks.push(buf.subarray(offset));
  return Buffer.concat(chunks);
}

async function handleModerasiBukti(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireRoles(["admin"], req);
    if (!authCheck.ok) return authCheck.response;
    const { actor } = authCheck;
    const { id } = await context.params;

    const body = await req.json();
    const parsed = moderasiBuktiSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);

    const admin = createAdminClient();
    const { data: bukti } = await admin
      .from("laporan_bukti")
      .select("id, laporan_id, jenis, path_private, moderasi")
      .eq("id", id)
      .maybeSingle();

    if (!bukti) {
      return apiError("NOT_FOUND", "Data bukti tidak ditemukan.", 404);
    }

    const { data: laporan } = await admin
      .from("laporan")
      .select("id, kasus_id")
      .eq("id", bukti.laporan_id)
      .maybeSingle();

    let pathPublic: string | null = null;

    // Hanya bukti 'foto' makanan yang boleh dipindah ke bukti-public setelah disetujui;
    // bukti 'medis' tetap di bukti-private walau terverifikasi untuk menjaga privasi medis.
    if (parsed.data.moderasi === "disetujui" && bukti.jenis === "foto") {
      const { data: downloaded, error: dlErr } = await admin.storage
        .from("bukti-private")
        .download(bukti.path_private);

      if (!dlErr && downloaded) {
        const rawBuf = Buffer.from(await downloaded.arrayBuffer());
        const cleanBuf = stripJpegExif(rawBuf);
        const ext = bukti.path_private.split(".").pop()?.toLowerCase() ?? "jpg";
        const contentType =
          ext === "png"
            ? "image/png"
            : ext === "webp"
            ? "image/webp"
            : "image/jpeg";

        const destPath = `moderated/${bukti.id}.${ext}`;
        const { error: upErr } = await admin.storage
          .from("bukti-public")
          .upload(destPath, cleanBuf, {
            contentType,
            upsert: true,
          });

        if (!upErr) {
          pathPublic = destPath;
        }
      }
    }

    const { error: updErr } = await admin
      .from("laporan_bukti")
      .update({
        moderasi: parsed.data.moderasi,
        path_public: pathPublic,
        catatan_moderasi: parsed.data.catatan_moderasi ?? null,
        dimoderasi_oleh: actor.userId,
      })
      .eq("id", id);

    if (updErr) {
      return apiError("DB_ERROR", "Gagal memperbarui status moderasi bukti.", 500);
    }

    await admin.from("status_log").insert({
      kasus_id: laporan?.kasus_id ?? null,
      laporan_id: bukti.laporan_id,
      aktor_id: actor.userId,
      aktor_peran: "admin",
      aksi: `moderasi_bukti_${parsed.data.moderasi}`,
      dari: bukti.moderasi,
      ke: parsed.data.moderasi,
      alasan:
        parsed.data.catatan_moderasi ??
        `Bukti ${bukti.jenis} telah diperiksa dan ${parsed.data.moderasi} oleh admin.`,
    });

    return apiOk({
      id,
      moderasi: parsed.data.moderasi,
      path_public: pathPublic,
      public_url: pathPublic
        ? admin.storage.from("bukti-public").getPublicUrl(pathPublic).data
            .publicUrl
        : null,
      pesan: `Bukti berhasil dimoderasi (${parsed.data.moderasi}).`,
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Gagal memproses moderasi bukti.", 500);
  }
}

export const POST = handleModerasiBukti;
export const PATCH = handleModerasiBukti;
