import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { apiError, apiOk } from "@/lib/server/api-response";
import { requireRoles } from "@/lib/server/auth-guard";
import {
  rekalkulasiReputasiSemuaPelaporKasus,
  rekalkulasiTrustScoreSppg,
} from "@/lib/server/kasus-service";
import type { LevelKasus } from "@/lib/supabase/types";

/**
 * POST /api/persetujuan/[id]/setujui
 * Persetujuan admin kedua (TRUST_AND_SAFETY.md §8):
 * Admin yang menyetujui WAJIB berbeda dengan admin pengaju (diajukan_oleh <> disetujui_oleh).
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireRoles(["admin"], req);
    if (!authCheck.ok) return authCheck.response;
    const { actor } = authCheck;
    const { id } = await context.params;

    const admin = createAdminClient();
    const { data: persetujuan } = await admin
      .from("persetujuan")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!persetujuan) {
      return apiError(
        "NOT_FOUND",
        "Pengajuan persetujuan ganda tidak ditemukan.",
        404
      );
    }

    if (persetujuan.status !== "pending") {
      return apiError(
        "ALREADY_PROCESSED",
        `Pengajuan ini sudah berstatus '${persetujuan.status}'.`,
        400
      );
    }

    if (persetujuan.diajukan_oleh === actor.userId) {
      return apiError(
        "SAME_ADMIN_FORBIDDEN",
        "Persetujuan ganda membutuhkan admin kedua yang berbeda dari admin pengaju.",
        403
      );
    }

    const { data: kasus } = await admin
      .from("kasus")
      .select("id, sppg_id, level")
      .eq("id", persetujuan.kasus_id)
      .maybeSingle();

    if (!kasus) {
      return apiError("KASUS_NOT_FOUND", "Kasus terkait tidak ditemukan.", 404);
    }

    const { error: updPersErr } = await admin
      .from("persetujuan")
      .update({
        disetujui_oleh: actor.userId,
        status: "disetujui",
      })
      .eq("id", id);

    if (updPersErr) {
      return apiError(
        "DB_ERROR",
        "Gagal mencatat persetujuan admin kedua.",
        500
      );
    }

    const targetLevel = persetujuan.aksi as LevelKasus;
    const hasilAkhirKasus =
      targetLevel === "selesai"
        ? persetujuan.hasil_akhir === "tidak_terbukti"
          ? "tidak_terbukti"
          : "perbaikan_selesai"
        : null;

    await admin
      .from("kasus")
      .update({
        level: targetLevel,
        menunggu_admin: false,
        ditutup_at: new Date().toISOString(),
        hasil_akhir: hasilAkhirKasus,
        ringkasan_tindak_lanjut:
          targetLevel === "selesai" ? persetujuan.alasan : undefined,
      })
      .eq("id", kasus.id);

    const aksiLog =
      targetLevel === "ditolak" &&
      persetujuan.hasil_akhir === "terindikasi_palsu"
        ? "tolak_palsu"
        : "persetujuan_ganda_selesai";

    await admin.from("status_log").insert({
      kasus_id: kasus.id,
      aktor_id: actor.userId,
      aktor_peran: "admin",
      aksi: aksiLog,
      dari: kasus.level,
      ke: targetLevel,
      alasan: `Disetujui 2/2 admin berbeda (pengaju: ${persetujuan.diajukan_oleh.slice(
        0,
        8
      )}, penyetuju: ${actor.userId.slice(0, 8)}): ${persetujuan.alasan}`,
    });

    await rekalkulasiTrustScoreSppg(kasus.sppg_id);
    await rekalkulasiReputasiSemuaPelaporKasus(kasus.id);

    return apiOk({
      persetujuan_id: id,
      kasus_id: kasus.id,
      level_baru: targetLevel,
      pesan:
        "Persetujuan admin kedua terpenuhi (2/2). Perubahan status kasus telah dijalankan.",
    });
  } catch {
    return apiError(
      "INTERNAL_ERROR",
      "Gagal memproses persetujuan ganda.",
      500
    );
  }
}
