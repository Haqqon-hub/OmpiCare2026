import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ubahStatusKasusSchema } from "@/lib/validations/kasus";
import {
  apiError,
  apiOk,
  apiValidationError,
} from "@/lib/server/api-response";
import { requireRoles } from "@/lib/server/auth-guard";
import {
  butuhPersetujuanDuaAdmin,
  sanitizeCatatanPII,
} from "@/lib/server/domain-rules";
import {
  kirimPeringatanAntarSekolah,
  rekalkulasiReputasiSemuaPelaporKasus,
  rekalkulasiTrustScoreSppg,
} from "@/lib/server/kasus-service";
import type { LevelKasus } from "@/lib/supabase/types";

async function handleUbahStatus(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireRoles(["admin"], req);
    if (!authCheck.ok) return authCheck.response;
    const { actor } = authCheck;
    const { id: kasusId } = await context.params;

    const body = await req.json();
    const parsed = ubahStatusKasusSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);

    const {
      ke,
      alasan,
      hasil_akhir,
      kategori_penolakan,
      ringkasan_tindak_lanjut,
    } = parsed.data;

    const admin = createAdminClient();
    const { data: kasus } = await admin
      .from("kasus")
      .select("id, sppg_id, level")
      .eq("id", kasusId)
      .maybeSingle();

    if (!kasus) {
      return apiError("KASUS_NOT_FOUND", "Kasus tidak ditemukan.", 404);
    }

    const levelSaatIni = kasus.level as LevelKasus;
    if (levelSaatIni === ke) {
      return apiError(
        "NO_STATUS_CHANGE",
        `Kasus sudah berada pada status '${ke}'.`,
        400
      );
    }

    // Syarat naik ke Waspada: wajib sudah ada minimal 1 konfirmasi dari guru/sekolah/puskesmas (TRUST_AND_SAFETY.md §4)
    if (ke === "waspada") {
      const { count: konfCount } = await admin
        .from("konfirmasi")
        .select("id", { count: "exact", head: true })
        .eq("kasus_id", kasusId);

      if (!konfCount || konfCount === 0) {
        return apiError(
          "CONFIRMATION_REQUIRED",
          "Status tidak dapat dinaikkan ke Waspada sebelum ada konfirmasi dari sekolah, guru terverifikasi, atau Puskesmas.",
          400
        );
      }
    }

    // Syarat naik ke Terkonfirmasi: wajib sudah ada hasil lab positif
    if (ke === "terkonfirmasi") {
      const { count: labPosCount } = await admin
        .from("hasil_lab")
        .select("id", { count: "exact", head: true })
        .eq("kasus_id", kasusId)
        .eq("positif", true);

      if (!labPosCount || labPosCount === 0) {
        return apiError(
          "LAB_POSITIVE_REQUIRED",
          "Status Terkonfirmasi membutuhkan unggahan hasil laboratorium yang menyatakan positif.",
          400
        );
      }
    }

    const alasanBersih = sanitizeCatatanPII(alasan) ?? alasan;

    // Cek apakah butuh persetujuan 2 admin berbeda (TRUST_AND_SAFETY.md §8)
    if (butuhPersetujuanDuaAdmin(levelSaatIni, ke)) {
      const { data: existingPending } = await admin
        .from("persetujuan")
        .select("id, diajukan_oleh")
        .eq("kasus_id", kasusId)
        .eq("aksi", ke)
        .eq("status", "pending")
        .maybeSingle();

      if (existingPending) {
        return apiError(
          "DUAL_APPROVAL_ALREADY_PENDING",
          "Pengajuan aksi ini sudah ada dan sedang menunggu persetujuan admin kedua yang berbeda.",
          409
        );
      }

      const encodedHasilAkhir =
        ke === "ditolak"
          ? kategori_penolakan ?? "tidak_cukup_bukti"
          : hasil_akhir ?? "perbaikan_selesai";

      const { data: pengajuan, error: pErr } = await admin
        .from("persetujuan")
        .insert({
          kasus_id: kasusId,
          aksi: ke,
          hasil_akhir: encodedHasilAkhir,
          alasan: alasanBersih,
          diajukan_oleh: actor.userId,
          status: "pending",
        })
        .select("*")
        .single();

      if (pErr || !pengajuan) {
        return apiError(
          "APPROVAL_CREATE_FAILED",
          "Gagal membuat pengajuan persetujuan ganda.",
          500
        );
      }

      await admin.from("status_log").insert({
        kasus_id: kasusId,
        aktor_id: actor.userId,
        aktor_peran: "admin",
        aksi: "pengajuan_persetujuan_ganda",
        dari: levelSaatIni,
        ke,
        alasan: `Menunggu persetujuan 1/2 admin: ${alasanBersih}`,
      });

      return apiOk(
        {
          menunggu_persetujuan_kedua: true,
          persetujuan: pengajuan,
          pesan:
            "Aksi sensitif tercatat (1/2). Perubahan status baru akan dieksekusi setelah disetujui oleh admin kedua yang berbeda.",
        },
        202
      );
    }

    // Eksekusi langsung jika tidak membutuhkan 2 admin
    const isTerminal = ke === "selesai" || ke === "ditolak";
    const { error: updErr } = await admin
      .from("kasus")
      .update({
        level: ke,
        menunggu_admin: false,
        ditutup_at: isTerminal ? new Date().toISOString() : null,
        hasil_akhir:
          ke === "selesai" ? hasil_akhir ?? "perbaikan_selesai" : null,
        ringkasan_tindak_lanjut:
          ringkasan_tindak_lanjut ??
          (ke === "selesai" ? alasanBersih : undefined),
      })
      .eq("id", kasusId);

    if (updErr) {
      return apiError("DB_ERROR", "Gagal memperbarui status kasus.", 500);
    }

    if (ke === "sinyal" || ke === "waspada") {
      await kirimPeringatanAntarSekolah(kasusId, kasus.sppg_id);
    }

    const aksiLog =
      ke === "ditolak"
        ? kategori_penolakan === "terindikasi_palsu"
          ? "tolak_palsu"
          : "tolak"
        : "naik_level";

    await admin.from("status_log").insert({
      kasus_id: kasusId,
      aktor_id: actor.userId,
      aktor_peran: "admin",
      aksi: aksiLog,
      dari: levelSaatIni,
      ke,
      alasan: alasanBersih,
    });

    await rekalkulasiTrustScoreSppg(kasus.sppg_id);
    await rekalkulasiReputasiSemuaPelaporKasus(kasusId);

    return apiOk({
      menunggu_persetujuan_kedua: false,
      kasus_id: kasusId,
      dari: levelSaatIni,
      ke,
      pesan: `Status kasus berhasil diperbarui menjadi '${ke}'.`,
    });
  } catch {
    return apiError(
      "INTERNAL_ERROR",
      "Gagal memproses perubahan status kasus.",
      500
    );
  }
}

export const POST = handleUbahStatus;
export const PATCH = handleUbahStatus;
