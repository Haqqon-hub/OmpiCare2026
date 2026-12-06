import { type NextRequest } from "next/server";
import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { buatUndanganSchema } from "@/lib/validations/undangan";
import {
  apiError,
  apiOk,
  apiValidationError,
} from "@/lib/server/api-response";
import { requireRoles } from "@/lib/server/auth-guard";

function buatKodeUndanganAcak(peran: "guru" | "siswa"): string {
  const prefix = peran === "guru" ? "GURU" : "SISWA";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let token = "";
  for (let i = 0; i < 6; i++) {
    token += chars[crypto.randomInt(0, chars.length)];
  }
  return `${prefix}-${token}`;
}

/**
 * GET /api/undangan — Daftar kode undangan milik sekolah pembuat (atau semua untuk admin).
 * POST /api/undangan — Membuat kode undangan baru untuk guru (default 1x pakai) atau kelas siswa (default maks 40x pakai).
 */
export async function GET(req: NextRequest) {
  try {
    const authCheck = await requireRoles(["sekolah", "admin"], req);
    if (!authCheck.ok) return authCheck.response;
    const { actor } = authCheck;

    const admin = createAdminClient();
    let query = admin
      .from("undangan")
      .select("*, sekolah:sekolah_id (id, nama, npsn)")
      .order("created_at", { ascending: false });

    if (actor.profile.peran === "sekolah") {
      if (!actor.profile.sekolah_id) {
        return apiOk({ data: [] });
      }
      query = query.eq("sekolah_id", actor.profile.sekolah_id);
    }

    const { data, error } = await query;
    if (error) {
      return apiError("DB_ERROR", "Gagal memuat daftar kode undangan.", 500);
    }

    return apiOk({ data: data ?? [] });
  } catch {
    return apiError("INTERNAL_ERROR", "Terjadi kesalahan pada server.", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const authCheck = await requireRoles(["sekolah", "admin"], req);
    if (!authCheck.ok) return authCheck.response;
    const { actor } = authCheck;

    const body = await req.json();
    const parsed = buatUndanganSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);

    const sekolahId =
      actor.profile.peran === "sekolah"
        ? actor.profile.sekolah_id
        : parsed.data.sekolah_id ?? actor.profile.sekolah_id;

    if (!sekolahId) {
      return apiError(
        "SEKOLAH_REQUIRED",
        "Pilih sekolah terlebih dahulu untuk membuat kode undangan.",
        400
      );
    }

    const maksPakai =
      parsed.data.maks_pakai ?? (parsed.data.peran === "guru" ? 1 : 40);
    const berlakuSampai = new Date(
      Date.now() + parsed.data.hari_berlaku * 24 * 3600_000
    ).toISOString();

    const admin = createAdminClient();
    const kode = buatKodeUndanganAcak(parsed.data.peran);

    const { data, error } = await admin
      .from("undangan")
      .insert({
        kode,
        sekolah_id: sekolahId,
        peran: parsed.data.peran,
        kelas: parsed.data.kelas ?? null,
        maks_pakai: maksPakai,
        dipakai: 0,
        berlaku_sampai: berlakuSampai,
        dicabut: false,
        dibuat_oleh: actor.userId,
      })
      .select("*")
      .single();

    if (error || !data) {
      return apiError("DB_ERROR", "Gagal membuat kode undangan.", 500);
    }

    return apiOk({ undangan: data }, 201);
  } catch {
    return apiError("INTERNAL_ERROR", "Gagal membuat kode undangan.", 500);
  }
}
