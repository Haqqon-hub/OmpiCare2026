import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { apiError, apiOk } from "@/lib/server/api-response";
import { requireRoles } from "@/lib/server/auth-guard";

/**
 * GET /api/audit
 * Mengambil jejak audit permanen (status_log) untuk halaman /admin/audit.
 */
export async function GET(req: NextRequest) {
  try {
    const authCheck = await requireRoles(["admin"], req);
    if (!authCheck.ok) return authCheck.response;

    const { searchParams } = new URL(req.url);
    const limit = Math.min(
      200,
      Math.max(10, Number(searchParams.get("limit") ?? "100") || 100)
    );
    const aksi = searchParams.get("aksi")?.trim() ?? "";

    const admin = createAdminClient();
    let query = admin
      .from("status_log")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (aksi) {
      query = query.eq("aksi", aksi);
    }

    const { data, error } = await query;
    if (error) {
      return apiError("DB_ERROR", "Gagal memuat log audit.", 500);
    }

    return apiOk({
      append_only: true,
      data: data ?? [],
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Terjadi kesalahan pada server.", 500);
  }
}
