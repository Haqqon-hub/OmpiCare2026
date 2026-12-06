import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { bukaIdentitasSchema } from "@/lib/validations/kasus";
import {
  apiError,
  apiOk,
  apiValidationError,
} from "@/lib/server/api-response";
import { requireRoles } from "@/lib/server/auth-guard";

/**
 * POST /api/laporan/[id]/buka-identitas
 * Membuka kontak akun pelapor khusus untuk investigasi darurat oleh Admin,
 * WAJIB menyertakan alasan tertulis dan tercatat permanen di status_log (TRUST_AND_SAFETY.md §6).
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireRoles(["admin"], req);
    if (!authCheck.ok) return authCheck.response;
    const { actor } = authCheck;
    const { id: laporanId } = await context.params;

    const body = await req.json();
    const parsed = bukaIdentitasSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);

    const admin = createAdminClient();
    const { data: laporan } = await admin
      .from("laporan")
      .select(
        "id, kode_lacak, kasus_id, pelapor_id, pelapor:pelapor_id (peran, nama_tampil, phone_mask, kelas)"
      )
      .eq("id", laporanId)
      .maybeSingle();

    if (!laporan) {
      return apiError("NOT_FOUND", "Laporan tidak ditemukan.", 404);
    }

    // Catat aksi pembukaan identitas terlebih dahulu di status_log permanen
    const { error: logErr } = await admin.from("status_log").insert({
      kasus_id: laporan.kasus_id,
      laporan_id: laporan.id,
      aktor_id: actor.userId,
      aktor_peran: "admin",
      aksi: "buka_identitas",
      dari: "masked",
      ke: "unmasked_admin",
      alasan: parsed.data.alasan,
    });

    if (logErr) {
      return apiError(
        "AUDIT_LOG_FAILED",
        "Gagal mencatat audit log pembukaan identitas; akses dibatalkan.",
        500
      );
    }

    const { data: authUser } = await admin.auth.admin.getUserById(
      laporan.pelapor_id
    );
    const pelaporObj = laporan.pelapor as unknown as {
      peran: string;
      nama_tampil: string | null;
      phone_mask: string | null;
      kelas: string | null;
    } | null;

    return apiOk({
      tercatat_di_audit_log: true,
      kode_lacak: laporan.kode_lacak,
      identitas_terbatas: {
        peran: pelaporObj?.peran ?? "publik",
        nama_tampil: pelaporObj?.nama_tampil ?? null,
        phone_mask: pelaporObj?.phone_mask ?? null,
        email_terdaftar: authUser?.user?.email ?? null,
        kelas: pelaporObj?.kelas ?? null,
      },
    });
  } catch {
    return apiError(
      "INTERNAL_ERROR",
      "Gagal memproses pembukaan identitas.",
      500
    );
  }
}
