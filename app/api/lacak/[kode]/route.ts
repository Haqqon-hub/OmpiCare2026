import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { apiError, apiOk } from "@/lib/server/api-response";

/**
 * GET /api/lacak/[kode]
 * Mengambil status dan timeline publik yang aman berdasarkan kode lacak (contoh: CD-2612-0142).
 * PENTING (AGENTS.md #3 & TRUST_AND_SAFETY.md §4):
 * - Tidak pernah mengembalikan pelapor_id, phone_hash, device_hash, ip_hash, atau skor mentah pelapor.
 * - Nama dapur SPPG hanya ditampilkan jika level kasus >= 'waspada' ('waspada', 'terkonfirmasi', 'selesai').
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ kode: string }> }
) {
  try {
    const { kode } = await context.params;
    const kodeNormalized = decodeURIComponent(kode).trim().toUpperCase();

    if (!/^CD-\d{4}-[A-Z0-9]{4}$/.test(kodeNormalized)) {
      return apiError(
        "NOT_FOUND",
        "Kode lacak tidak ditemukan. Periksa kembali penulisan kode (contoh: CD-2612-0142).",
        404
      );
    }

    const admin = createAdminClient();
    const { data: laporan, error } = await admin
      .from("laporan")
      .select(
        "id, kode_lacak, kasus_id, sppg_id, tingkat, kategori, waktu_makan, created_at, sekolah:sekolah_id (nama, kecamatan)"
      )
      .eq("kode_lacak", kodeNormalized)
      .maybeSingle();

    if (error || !laporan) {
      return apiError(
        "NOT_FOUND",
        "Kode lacak tidak ditemukan. Pastikan kode yang dimasukkan sudah benar.",
        404
      );
    }

    let kasusInfo: Record<string, unknown> | null = null;
    let timeline: Array<Record<string, unknown>> = [];
    let tanggapanDapur: Array<Record<string, unknown>> = [];
    let hasilLabRingkas: Array<Record<string, unknown>> = [];

    if (laporan.kasus_id) {
      const { data: kasus } = await admin
        .from("kasus")
        .select(
          "id, level, jumlah_laporan, dibuka_at, ditutup_at, hasil_akhir, ringkasan_tindak_lanjut, sppg:sppg_id (id, kode, nama, kecamatan, is_simulasi)"
        )
        .eq("id", laporan.kasus_id)
        .maybeSingle();

      if (kasus) {
        const bolehTampilNamaDapur = [
          "waspada",
          "terkonfirmasi",
          "selesai",
        ].includes(kasus.level);
        const sppgObj = kasus.sppg as unknown as {
          id: string;
          kode: string;
          nama: string;
          kecamatan: string;
          is_simulasi: boolean;
        } | null;

        kasusInfo = {
          id: kasus.id,
          level: kasus.level,
          jumlah_laporan: kasus.jumlah_laporan,
          dibuka_at: kasus.dibuka_at,
          ditutup_at: kasus.ditutup_at,
          hasil_akhir: kasus.hasil_akhir,
          ringkasan_tindak_lanjut: kasus.ringkasan_tindak_lanjut,
          kecamatan: sppgObj?.kecamatan ?? null,
          sppg_id: bolehTampilNamaDapur ? sppgObj?.id ?? null : null,
          sppg_nama: bolehTampilNamaDapur
            ? sppgObj?.nama ?? null
            : "Disembunyikan hingga terverifikasi",
          is_simulasi: sppgObj?.is_simulasi ?? true,
        };

        const { data: logs } = await admin
          .from("v_status_log_publik")
          .select("id, aktor_peran, aksi, dari, ke, alasan, created_at")
          .or(`kasus_id.eq.${kasus.id},laporan_id.eq.${laporan.id}`)
          .order("created_at", { ascending: true });

        timeline = logs ?? [];

        if (bolehTampilNamaDapur || kasus.level === "sinyal") {
          const { data: tanggapan } = await admin
            .from("tanggapan_sppg")
            .select("id, isi, lampiran, created_at")
            .eq("kasus_id", kasus.id)
            .eq("disembunyikan", false)
            .order("created_at", { ascending: false });

          tanggapanDapur = tanggapan ?? [];
        }

        if (kasus.level === "terkonfirmasi" || kasus.level === "selesai") {
          const { data: labs } = await admin
            .from("hasil_lab")
            .select("id, positif, ringkasan, is_simulasi, created_at")
            .eq("kasus_id", kasus.id)
            .order("created_at", { ascending: false });

          hasilLabRingkas = labs ?? [];
        }
      }
    } else {
      const { data: logs } = await admin
        .from("v_status_log_publik")
        .select("id, aktor_peran, aksi, dari, ke, alasan, created_at")
        .eq("laporan_id", laporan.id)
        .order("created_at", { ascending: true });

      timeline = logs ?? [];
    }

    const sekolahObj = laporan.sekolah as unknown as {
      nama: string;
      kecamatan: string;
    } | null;

    return apiOk({
      label_data: "Data simulasi OmpiCare",
      laporan: {
        kode_lacak: laporan.kode_lacak,
        tingkat: laporan.tingkat,
        kategori: laporan.kategori,
        waktu_makan: laporan.waktu_makan,
        dikirim_at: laporan.created_at,
        kecamatan: sekolahObj?.kecamatan ?? null,
      },
      kasus: kasusInfo,
      tanggapan_sppg: tanggapanDapur,
      hasil_lab: hasilLabRingkas,
      timeline,
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Gagal memuat status laporan.", 500);
  }
}
