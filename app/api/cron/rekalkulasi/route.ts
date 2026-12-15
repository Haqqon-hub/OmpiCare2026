import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { apiError, apiOk } from "@/lib/server/api-response";
import { getCronSecret } from "@/lib/server/env";
import { timingSafeEqualString } from "@/lib/server/hash";
import { rekalkulasiTrustScoreSppg } from "@/lib/server/kasus-service";

/**
 * GET /api/cron/rekalkulasi
 * Dipanggil oleh Vercel Cron setiap 15 menit (dilindungi CRON_SECRET wajib / fail-closed) untuk:
 * 1. Menutup jendela kasus level 'masuk' yang sudah > 72 jam tanpa laporan baru (ARCHITECTURE.md §5.4).
 * 2. Menghitung ulang skor_kepercayaan seluruh dapur SPPG.
 * 3. Membersihkan baris rate_limits dan otp_codes yang sudah kedaluwarsa.
 */
export async function GET(req: NextRequest) {
  try {
    const cronSecret = getCronSecret();
    const authHeader = req.headers.get("authorization") ?? "";

    if (
      !cronSecret ||
      !timingSafeEqualString(authHeader, `Bearer ${cronSecret}`)
    ) {
      return apiError(
        "UNAUTHORIZED_CRON",
        "Token otorisasi cron tidak valid.",
        401
      );
    }

    const admin = createAdminClient();
    const nowIso = new Date().toISOString();
    const batas72JamLaluIso = new Date(
      Date.now() - 72 * 3600_000
    ).toISOString();

    // 1. Tutup jendela kasus level 'masuk' yang tidak berkembang selama > 72 jam
    const { data: kasusKedaluwarsa } = await admin
      .from("kasus")
      .select("id")
      .eq("level", "masuk")
      .is("ditutup_at", null)
      .lt("terakhir_laporan_at", batas72JamLaluIso);

    const closedIds = (kasusKedaluwarsa ?? []).map((k) => k.id as string);
    if (closedIds.length > 0) {
      await admin
        .from("kasus")
        .update({
          level: "ditolak",
          ditutup_at: nowIso,
          ringkasan_tindak_lanjut:
            "Jendela pemantauan 72 jam berakhir tanpa memenuhi ambang sinyal klaster maupun konfirmasi.",
        })
        .in("id", closedIds);

      const logRows = closedIds.map((kid) => ({
        kasus_id: kid,
        aktor_id: null,
        aktor_peran: null,
        aksi: "tutup_jendela_72_jam",
        dari: "masuk",
        ke: "ditolak",
        alasan:
          "Ditutup otomatis oleh sistem: melewati jendela 72 jam tanpa laporan tambahan yang memenuhi sinyal.",
      }));
      await admin.from("status_log").insert(logRows);
    }

    // 2. Rekalkulasi skor kepercayaan seluruh SPPG
    const { data: sppgRows } = await admin.from("sppg").select("id");
    let sppgUpdated = 0;
    for (const s of sppgRows ?? []) {
      await rekalkulasiTrustScoreSppg(s.id as string);
      sppgUpdated += 1;
    }

    // 3. Bersihkan entri rate_limits dan otp_codes yang kedaluwarsa (A1)
    const [{ count: rateLimitsCleaned }, { count: otpCleaned }] =
      await Promise.all([
        admin
          .from("rate_limits")
          .delete({ count: "exact" })
          .lt("reset_at", nowIso),
        admin
          .from("otp_codes")
          .delete({ count: "exact" })
          .lt("expires_at", nowIso),
      ]);

    return apiOk({
      ok: true,
      kasus_masuk_ditutup: closedIds.length,
      sppg_direkalkulasi: sppgUpdated,
      rate_limits_dibersihkan: rateLimitsCleaned ?? 0,
      otp_kedaluwarsa_dibersihkan: otpCleaned ?? 0,
      dijalankan_pada: nowIso,
    });
  } catch {
    return apiError(
      "INTERNAL_ERROR",
      "Gagal menjalankan rekalkulasi berkala.",
      500
    );
  }
}
