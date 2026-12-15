import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedActor } from "@/lib/server/auth-guard";
import { apiError, apiOk } from "@/lib/server/api-response";

/**
 * GET /api/kasus
 * Daftar kasus dengan penyaringan otomatis berdasarkan peran pemanggil:
 * - Publik / Siswa: hanya dari v_kasus_publik (tanpa 'masuk'/'ditolak'; 'sinyal' tanpa nama dapur).
 * - SPPG: hanya kasus dapurnya sendiri dengan level >= 'sinyal' (ringkasan agregat tanpa PII).
 * - Guru / Sekolah: kasus pada SPPG sekolahnya.
 * - Admin / Puskesmas: seluruh antrean kasus diurutkan menurut skor_total tertinggi.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const tab = searchParams.get("tab")?.trim().toLowerCase() ?? "aktif";
    const levelFilter = searchParams.get("level")?.trim().toLowerCase() ?? "";

    const actor = await getAuthenticatedActor(req);
    const peran = actor?.profile.peran ?? "publik";
    const admin = createAdminClient();

    // 1. Admin & Puskesmas: antrean lengkap
    if (peran === "admin" || peran === "puskesmas") {
      let query = admin
        .from("kasus")
        .select(
          "*, sppg:sppg_id (id, kode, nama, kecamatan, slhs_status, skor_kepercayaan)"
        )
        .order("skor_total", { ascending: false })
        .order("dibuka_at", { ascending: false });

      if (levelFilter) {
        query = query.eq("level", levelFilter);
      } else if (tab === "aktif") {
        query = query.not("level", "in", '("selesai","ditolak")');
      } else if (tab === "selesai") {
        query = query.in("level", ["selesai", "ditolak"]);
      }

      const { data, error } = await query;
      if (error) return apiError("DB_ERROR", "Gagal memuat antrean kasus.", 500);

      return apiOk({
        label_data: "Data simulasi OmpiCare",
        peran_akses: peran,
        data: data ?? [],
      });
    }

    // 2. SPPG: hanya agregat kasus dapurnya sendiri (level >= sinyal)
    if (peran === "sppg") {
      if (!actor?.profile.sppg_id) {
        return apiOk({ label_data: "Data simulasi OmpiCare", data: [] });
      }
      const { data, error } = await admin
        .from("kasus")
        .select(
          "id, sppg_id, level, jumlah_laporan, dibuka_at, ditutup_at, hasil_akhir, ringkasan_tindak_lanjut"
        )
        .eq("sppg_id", actor.profile.sppg_id)
        .not("level", "in", '("masuk","ditolak")')
        .order("dibuka_at", { ascending: false });

      if (error) return apiError("DB_ERROR", "Gagal memuat kasus SPPG.", 500);

      return apiOk({
        label_data: "Data simulasi OmpiCare",
        peran_akses: "sppg",
        data: data ?? [],
      });
    }

    // 3. Guru / Sekolah jika meminta scope=sekolah
    if (
      (peran === "guru" || peran === "sekolah") &&
      searchParams.get("scope") === "sekolah"
    ) {
      let sppgSekolahId = actor?.profile.sppg_id ?? null;
      if (!sppgSekolahId && actor?.profile.sekolah_id) {
        const { data: sek } = await admin
          .from("sekolah")
          .select("sppg_id")
          .eq("id", actor.profile.sekolah_id)
          .maybeSingle();
        sppgSekolahId = (sek?.sppg_id as string | null) ?? null;
      }

      if (!sppgSekolahId) {
        return apiOk({ label_data: "Data simulasi OmpiCare", data: [] });
      }

      const { data, error } = await admin
        .from("kasus")
        .select(
          "id, level, jumlah_laporan, pelapor_independen, menunggu_admin, dibuka_at, ditutup_at, hasil_akhir, ringkasan_tindak_lanjut"
        )
        .eq("sppg_id", sppgSekolahId)
        .neq("level", "ditolak")
        .order("dibuka_at", { ascending: false });

      if (error) return apiError("DB_ERROR", "Gagal memuat kasus sekolah.", 500);
      return apiOk({
        label_data: "Data simulasi OmpiCare",
        peran_akses: peran,
        data: data ?? [],
      });
    }

    // 4. Publik: hanya melalui v_kasus_publik
    let pubQuery = admin
      .from("v_kasus_publik")
      .select("*")
      .order("dibuka_at", { ascending: false });

    if (tab === "selesai") {
      pubQuery = pubQuery.eq("level", "selesai");
    } else if (tab === "aktif") {
      pubQuery = pubQuery.in("level", ["sinyal", "waspada", "terkonfirmasi"]);
    }

    const { data, error } = await pubQuery;
    if (error) return apiError("DB_ERROR", "Gagal memuat daftar kasus publik.", 500);

    return apiOk({
      label_data: "Data simulasi OmpiCare",
      peran_akses: "publik",
      data: data ?? [],
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Terjadi kesalahan pada server.", 500);
  }
}
