import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { apiError, apiOk } from "@/lib/server/api-response";
import { requireRoles } from "@/lib/server/auth-guard";

export async function GET(req: NextRequest) {
  try {
    const authCheck = await requireRoles(["admin"], req);
    if (!authCheck.ok) return authCheck.response;

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status")?.trim() ?? "pending";

    const admin = createAdminClient();
    let query = admin
      .from("persetujuan")
      .select(
        "*, kasus:kasus_id (id, level, jumlah_laporan, sppg:sppg_id (nama, kecamatan))"
      )
      .order("created_at", { ascending: false });

    if (status !== "semua") {
      query = query.eq("status", status);
    }

    const { data, error } = await query;
    if (error) {
      return apiError("DB_ERROR", "Gagal memuat antrean persetujuan.", 500);
    }

    return apiOk({ data: data ?? [] });
  } catch {
    return apiError("INTERNAL_ERROR", "Terjadi kesalahan pada server.", 500);
  }
}
