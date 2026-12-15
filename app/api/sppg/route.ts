import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { apiError, apiOk } from "@/lib/server/api-response";

/**
 * GET /api/sppg
 * Direktori seluruh dapur SPPG beserta status SLHS, skor kepercayaan,
 * jumlah sekolah dilayani, dan status kasus terverifikasi aktif.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const kecamatan = searchParams.get("kecamatan")?.trim() ?? "";
    const q = searchParams.get("q")?.trim() ?? "";

    const admin = createAdminClient();
    let query = admin
      .from("sppg")
      .select(
        "id, kode, nama, alamat, kecamatan, lat, lng, slhs_status, slhs_berlaku, skor_kepercayaan, is_simulasi"
      )
      .order("skor_kepercayaan", { ascending: false });

    if (kecamatan) {
      query = query.eq("kecamatan", kecamatan);
    }
    if (q) {
      const safeQ = q.replace(/[%_]/g, "");
      query = query.or(
        `nama.ilike.%${safeQ}%,kode.ilike.%${safeQ}%,kecamatan.ilike.%${safeQ}%`
      );
    }

    const [{ data: sppgList, error }, { data: sekolahRows }, { data: kasusVerified }] =
      await Promise.all([
        query,
        admin.from("sekolah").select("sppg_id"),
        admin
          .from("kasus")
          .select("sppg_id, level")
          .in("level", ["waspada", "terkonfirmasi"])
          .is("ditutup_at", null),
      ]);

    if (error) {
      return apiError("DB_ERROR", "Gagal memuat direktori SPPG.", 500);
    }

    const sekolahCount = new Map<string, number>();
    for (const s of sekolahRows ?? []) {
      if (s.sppg_id) {
        sekolahCount.set(s.sppg_id, (sekolahCount.get(s.sppg_id) ?? 0) + 1);
      }
    }

    const levelAktifBySppg = new Map<string, "waspada" | "terkonfirmasi">();
    for (const k of kasusVerified ?? []) {
      const prev = levelAktifBySppg.get(k.sppg_id);
      if (!prev || k.level === "terkonfirmasi") {
        levelAktifBySppg.set(k.sppg_id, k.level);
      }
    }

    const items = (sppgList ?? []).map((d) => {
      const skor = d.skor_kepercayaan;
      const labelKepercayaan =
        skor >= 80 ? "Baik" : skor >= 60 ? "Cukup" : "Perlu perhatian";
      return {
        ...d,
        label_kepercayaan: labelKepercayaan,
        level_saat_ini: levelAktifBySppg.get(d.id) ?? "aman",
        jumlah_sekolah: sekolahCount.get(d.id) ?? 0,
      };
    });

    return apiOk({
      label_data: "Data simulasi OmpiCare",
      data: items,
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Terjadi kesalahan pada server.", 500);
  }
}
