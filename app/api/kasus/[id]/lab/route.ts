import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { inputHasilLabSchema } from "@/lib/validations/kasus";
import {
  apiError,
  apiOk,
  apiValidationError,
} from "@/lib/server/api-response";
import { requireRoles } from "@/lib/server/auth-guard";
import { sanitizeCatatanPII } from "@/lib/server/domain-rules";
import {
  rekalkulasiReputasiSemuaPelaporKasus,
  rekalkulasiTrustScoreSppg,
} from "@/lib/server/kasus-service";
import type { LevelKasus } from "@/lib/supabase/types";

/**
 * POST /api/kasus/[id]/lab
 * Input hasil pemeriksaan laboratorium (mode simulasi) oleh Puskesmas atau Admin.
 * Aturan TRUST_AND_SAFETY.md §4:
 * - positif = true  -> kasus naik ke 'terkonfirmasi' (hasil_akhir = 'terbukti')
 * - positif = false -> kasus ditutup sebagai 'selesai' (hasil_akhir = 'tidak_terbukti')
 *                      dan TIDAK mengurangi skor kepercayaan dapur SPPG.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireRoles(["puskesmas", "admin"], req);
    if (!authCheck.ok) return authCheck.response;
    const { actor } = authCheck;
    const { id: kasusId } = await context.params;

    const body = await req.json();
    const parsed = inputHasilLabSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);

    const admin = createAdminClient();
    const { data: kasus } = await admin
      .from("kasus")
      .select("id, sppg_id, level")
      .eq("id", kasusId)
      .maybeSingle();

    if (!kasus) {
      return apiError("KASUS_NOT_FOUND", "Kasus tidak ditemukan.", 404);
    }

    const ringkasanBersih =
      sanitizeCatatanPII(parsed.data.ringkasan) ?? parsed.data.ringkasan;
    const ringkasanSimulasi = ringkasanBersih.includes("Simulasi")
      ? ringkasanBersih
      : `[Data Simulasi] ${ringkasanBersih}`;

    const { data: labRow, error: labErr } = await admin
      .from("hasil_lab")
      .insert({
        kasus_id: kasusId,
        diunggah_oleh: actor.userId,
        positif: parsed.data.positif,
        ringkasan: ringkasanSimulasi,
        dokumen_path: parsed.data.dokumen_path ?? null,
        is_simulasi: true,
      })
      .select("*")
      .single();

    if (labErr || !labRow) {
      return apiError("DB_ERROR", "Gagal menyimpan hasil laboratorium.", 500);
    }

    const levelLama = kasus.level as LevelKasus;
    const levelBaru: LevelKasus = parsed.data.positif
      ? "terkonfirmasi"
      : "selesai";
    const hasilAkhir = parsed.data.positif ? "terbukti" : "tidak_terbukti";

    await admin
      .from("kasus")
      .update({
        level: levelBaru,
        menunggu_admin: false,
        ditutup_at: parsed.data.positif ? null : new Date().toISOString(),
        hasil_akhir: hasilAkhir,
        ringkasan_tindak_lanjut: ringkasanSimulasi,
      })
      .eq("id", kasusId);

    await admin.from("status_log").insert({
      kasus_id: kasusId,
      aktor_id: actor.userId,
      aktor_peran: actor.profile.peran,
      aksi: "hasil_lab",
      dari: levelLama,
      ke: levelBaru,
      alasan: ringkasanSimulasi,
    });

    await rekalkulasiTrustScoreSppg(kasus.sppg_id);
    await rekalkulasiReputasiSemuaPelaporKasus(kasusId);

    return apiOk(
      {
        hasil_lab: labRow,
        level_baru: levelBaru,
        hasil_akhir: hasilAkhir,
        pesan: parsed.data.positif
          ? "Hasil laboratorium positif dicatat; status kasus naik menjadi Terkonfirmasi."
          : "Hasil laboratorium negatif dicatat; kasus ditutup sebagai Selesai — Tidak Terbukti tanpa mengurangi skor kepercayaan dapur.",
      },
      201
    );
  } catch {
    return apiError(
      "INTERNAL_ERROR",
      "Gagal memproses unggahan hasil laboratorium.",
      500
    );
  }
}
