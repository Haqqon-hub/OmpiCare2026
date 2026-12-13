import "server-only";
import type { KasusDetailData, KasusLookupResult } from "@/lib/kasus-types";
import type {
  HasilLabRingkas,
  TanggapanSppgPublic,
  TimelineLogItem,
} from "@/lib/lacak-types";
import { createAdminClient } from "@/lib/supabase/admin";
import type { KategoriLaporan, SlhsStatus } from "@/lib/supabase/types";

function hasSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function buildFallbackKasusMap(): Map<string, KasusDetailData> {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();

  const entries: Array<[string, KasusDetailData]> = [
    [
      "33333333-3333-4333-8333-333333333301",
      {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: true,
        kasus: {
          id: "33333333-3333-4333-8333-333333333301",
          level: "waspada",
          jumlah_laporan: 2,
          pelapor_independen: 2,
          dibuka_at: hoursAgo(8),
          terakhir_laporan_at: hoursAgo(6),
          ditutup_at: null,
          hasil_akhir: null,
          ringkasan_tindak_lanjut:
            "Sampel makanan telah diambil sanitarian untuk pemeriksaan laboratorium.",
          kecamatan: "Tembalang",
          jumlah_sekolah_terdampak: 1,
          sppg: {
            id: "11111111-1111-4111-8111-111111111101",
            kode: "SPPG-SMG-01",
            nama: "[Simulasi] Dapur SPPG Tembalang 01",
            alamat: "Jl. Prof. Soedarto No. 10, Tembalang (Data Simulasi)",
            kecamatan: "Tembalang",
            slhs_status: "aktif",
            skor_kepercayaan: 82,
            is_simulasi: true,
          },
          ringkasan_agregat: {
            kategori: ["gejala", "basi"],
            gejala: ["mual", "muntah", "pusing"],
            estimasi_terdampak_dilaporkan: 10,
          },
        },
        foto_termoderasi: [],
        tanggapan_sppg: [
          {
            id: "77777777-7777-4777-8777-777777777701",
            isi: "[Data Simulasi] Kami telah menahan batch distribusi siang, menyerahkan sampel retain ke Puskesmas Tembalang, dan melakukan pengecekan ulang suhu penyimpanan.",
            lampiran: [],
            created_at: hoursAgo(4),
          },
        ],
        hasil_lab: [],
        timeline: [
          {
            id: "log-k1-1",
            aktor_peran: null,
            aksi: "laporan_diterima",
            dari: null,
            ke: "masuk",
            alasan: "Laporan awal diterima sistem (Data Simulasi).",
            created_at: hoursAgo(8),
          },
          {
            id: "log-k1-2",
            aktor_peran: null,
            aksi: "naik_level",
            dari: "masuk",
            ke: "sinyal",
            alasan:
              "Skor 24 jam mencapai 4.25 dari 2 pelapor independen. Peringatan dikirim ke sekolah terkait.",
            created_at: hoursAgo(6),
          },
          {
            id: "log-k1-3",
            aktor_peran: "guru",
            aksi: "konfirmasi",
            dari: "sinyal",
            ke: "sinyal",
            alasan: "Dikonfirmasi oleh guru terverifikasi.",
            created_at: hoursAgo(5.5),
          },
          {
            id: "log-k1-4",
            aktor_peran: "admin",
            aksi: "naik_level",
            dari: "sinyal",
            ke: "waspada",
            alasan:
              "Konfirmasi sekolah diverifikasi admin; kasus berstatus Waspada dan sedang diselidiki.",
            created_at: hoursAgo(5),
          },
          {
            id: "log-k1-5",
            aktor_peran: "sppg",
            aksi: "hak_jawab",
            dari: "waspada",
            ke: "waspada",
            alasan: "Dapur SPPG mengirimkan tanggapan hak jawab.",
            created_at: hoursAgo(4),
          },
        ],
      },
    ],
    [
      "33333333-3333-4333-8333-333333333302",
      {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: true,
        kasus: {
          id: "33333333-3333-4333-8333-333333333302",
          level: "terkonfirmasi",
          jumlah_laporan: 3,
          pelapor_independen: 3,
          dibuka_at: hoursAgo(36),
          terakhir_laporan_at: hoursAgo(28),
          ditutup_at: null,
          hasil_akhir: "terbukti",
          ringkasan_tindak_lanjut:
            "Operasional sementara dihentikan untuk audit sanitasi menyeluruh (Simulasi).",
          kecamatan: "Banyumanik",
          jumlah_sekolah_terdampak: 2,
          sppg: {
            id: "11111111-1111-4111-8111-111111111102",
            kode: "SPPG-SMG-02",
            nama: "[Simulasi] Dapur SPPG Banyumanik 01",
            alamat: "Jl. Setiabudi No. 45, Banyumanik (Data Simulasi)",
            kecamatan: "Banyumanik",
            slhs_status: "tidak_ada",
            skor_kepercayaan: 30,
            is_simulasi: true,
          },
          ringkasan_agregat: {
            kategori: ["gejala", "basi"],
            gejala: ["mual", "muntah", "diare"],
            estimasi_terdampak_dilaporkan: 21,
          },
        },
        foto_termoderasi: [],
        tanggapan_sppg: [],
        hasil_lab: [
          {
            id: "66666666-6666-4666-8666-666666666601",
            positif: true,
            ringkasan:
              "[Data Simulasi] Positif cemaran Bacillus cereus melebihi ambang batas aman pada sampel nasi kotak.",
            is_simulasi: true,
            created_at: hoursAgo(20),
          },
        ],
        timeline: [
          {
            id: "log-k2-1",
            aktor_peran: null,
            aksi: "laporan_diterima",
            dari: null,
            ke: "masuk",
            alasan: "Laporan dan bukti medis awal diterima sistem.",
            created_at: hoursAgo(36),
          },
          {
            id: "log-k2-2",
            aktor_peran: null,
            aksi: "naik_level",
            dari: "masuk",
            ke: "sinyal",
            alasan: "Ambang skor klaster terpenuhi.",
            created_at: hoursAgo(29),
          },
          {
            id: "log-k2-3",
            aktor_peran: "puskesmas",
            aksi: "konfirmasi",
            dari: "sinyal",
            ke: "waspada",
            alasan:
              "Sanitarian Puskesmas memeriksa pasien dan mengambil sampel makanan.",
            created_at: hoursAgo(27),
          },
          {
            id: "log-k2-4",
            aktor_peran: "puskesmas",
            aksi: "hasil_lab",
            dari: "waspada",
            ke: "terkonfirmasi",
            alasan:
              "Hasil laboratorium sampel menunjukkan cemaran positif (Data Simulasi).",
            created_at: hoursAgo(20),
          },
        ],
      },
    ],
    [
      "33333333-3333-4333-8333-333333333303",
      {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: true,
        kasus: {
          id: "33333333-3333-4333-8333-333333333303",
          level: "sinyal",
          jumlah_laporan: 2,
          pelapor_independen: 2,
          dibuka_at: hoursAgo(5),
          terakhir_laporan_at: hoursAgo(3),
          ditutup_at: null,
          hasil_akhir: null,
          ringkasan_tindak_lanjut: null,
          kecamatan: "Pedurungan",
          jumlah_sekolah_terdampak: 2,
          // WAJIB null di level sinyal agar nama dapur tidak tampil sebelum terverifikasi
          sppg: null,
          ringkasan_agregat: {
            kategori: ["gejala"],
            gejala: ["mual", "pusing"],
            estimasi_terdampak_dilaporkan: 5,
          },
        },
        foto_termoderasi: [],
        tanggapan_sppg: [],
        hasil_lab: [],
        timeline: [
          {
            id: "log-k3-1",
            aktor_peran: null,
            aksi: "laporan_diterima",
            dari: null,
            ke: "masuk",
            alasan: "Laporan diterima sistem dan masuk antrean pemantauan.",
            created_at: hoursAgo(5),
          },
          {
            id: "log-k3-2",
            aktor_peran: null,
            aksi: "naik_level",
            dari: "masuk",
            ke: "sinyal",
            alasan:
              "Skor 24 jam mencapai 3.5 dari 2 pelapor independen. Peringatan pemeriksaan dikirim ke sekolah terkait.",
            created_at: hoursAgo(3),
          },
        ],
      },
    ],
    [
      "33333333-3333-4333-8333-333333333305",
      {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: true,
        kasus: {
          id: "33333333-3333-4333-8333-333333333305",
          level: "selesai",
          jumlah_laporan: 2,
          pelapor_independen: 2,
          dibuka_at: hoursAgo(120),
          terakhir_laporan_at: hoursAgo(118),
          ditutup_at: hoursAgo(96),
          hasil_akhir: "tidak_terbukti",
          ringkasan_tindak_lanjut:
            "Uji laboratorium sampel makanan negatif cemaran bakteri; keluhan berasal dari faktor non-pangan MBG (Simulasi).",
          kecamatan: "Semarang Tengah",
          jumlah_sekolah_terdampak: 1,
          sppg: {
            id: "11111111-1111-4111-8111-111111111105",
            kode: "SPPG-SMG-05",
            nama: "[Simulasi] Dapur SPPG Semarang Tengah 01",
            alamat: "Jl. Pemuda No. 14, Semarang Tengah (Data Simulasi)",
            kecamatan: "Semarang Tengah",
            slhs_status: "aktif",
            skor_kepercayaan: 95,
            is_simulasi: true,
          },
          ringkasan_agregat: {
            kategori: ["gejala"],
            gejala: ["mual"],
            estimasi_terdampak_dilaporkan: 3,
          },
        },
        foto_termoderasi: [],
        tanggapan_sppg: [],
        hasil_lab: [
          {
            id: "66666666-6666-4666-8666-666666666602",
            positif: false,
            ringkasan:
              "[Data Simulasi] Negatif E. coli, Salmonella, dan Bacillus cereus pada seluruh sampel retain menu.",
            is_simulasi: true,
            created_at: hoursAgo(97),
          },
        ],
        timeline: [
          {
            id: "log-k5-1",
            aktor_peran: null,
            aksi: "laporan_diterima",
            dari: null,
            ke: "masuk",
            alasan: "Laporan diterima sistem.",
            created_at: hoursAgo(120),
          },
          {
            id: "log-k5-2",
            aktor_peran: null,
            aksi: "naik_level",
            dari: "masuk",
            ke: "sinyal",
            alasan: "Klaster 24 jam terpenuhi.",
            created_at: hoursAgo(118),
          },
          {
            id: "log-k5-3",
            aktor_peran: "admin",
            aksi: "naik_level",
            dari: "sinyal",
            ke: "waspada",
            alasan: "Diverifikasi untuk pemeriksaan sampel oleh Puskesmas.",
            created_at: hoursAgo(115),
          },
          {
            id: "log-k5-4",
            aktor_peran: "puskesmas",
            aksi: "hasil_lab",
            dari: "waspada",
            ke: "selesai",
            alasan: "Hasil lab negatif, kasus ditutup sebagai tidak terbukti.",
            created_at: hoursAgo(96),
          },
        ],
      },
    ],
  ];

  return new Map(entries);
}

/**
 * Mengambil detail kasus publik untuk halaman /kasus/[id].
 * Tidak pernah mengekspos kasus 'masuk'/'ditolak', skor_total, atau identitas pelapor.
 * Nama dapur SPPG hanya dikembalikan bila level >= 'waspada'.
 */
export async function getKasusDetailPublik(
  rawId: string,
): Promise<KasusLookupResult> {
  const id = decodeURIComponent(rawId).trim();

  if (!UUID_REGEX.test(id)) {
    return {
      found: false,
      message: "Kasus tidak ditemukan atau belum dipublikasikan.",
    };
  }

  if (!hasSupabaseEnv()) {
    const match = buildFallbackKasusMap().get(id);
    if (!match) {
      return {
        found: false,
        message: "Kasus tidak ditemukan atau belum dipublikasikan.",
      };
    }
    return { found: true, data: match };
  }

  try {
    const admin = createAdminClient();
    const { data: kasus, error } = await admin
      .from("kasus")
      .select(
        "id, level, jumlah_laporan, pelapor_independen, dibuka_at, terakhir_laporan_at, ditutup_at, hasil_akhir, ringkasan_tindak_lanjut, sppg:sppg_id (id, kode, nama, alamat, kecamatan, slhs_status, skor_kepercayaan, is_simulasi)",
      )
      .eq("id", id)
      .maybeSingle();

    if (
      error ||
      !kasus ||
      kasus.level === "masuk" ||
      kasus.level === "ditolak"
    ) {
      return {
        found: false,
        message: "Kasus tidak ditemukan atau belum dipublikasikan.",
      };
    }

    const sppgObj = kasus.sppg as unknown as {
      id: string;
      kode: string;
      nama: string;
      alamat: string;
      kecamatan: string;
      slhs_status: SlhsStatus;
      skor_kepercayaan: number;
      is_simulasi: boolean;
    };

    const bolehTampilSppg = ["waspada", "terkonfirmasi", "selesai"].includes(
      kasus.level,
    );

    const [
      { data: tanggapanRows },
      { data: labRows },
      { data: timelineRows },
      { data: laporanRows },
    ] = await Promise.all([
      admin
        .from("tanggapan_sppg")
        .select("id, isi, lampiran, created_at")
        .eq("kasus_id", id)
        .eq("disembunyikan", false)
        .order("created_at", { ascending: false }),
      admin
        .from("hasil_lab")
        .select("id, positif, ringkasan, is_simulasi, created_at")
        .eq("kasus_id", id)
        .order("created_at", { ascending: false }),
      admin
        .from("v_status_log_publik")
        .select("id, aktor_peran, aksi, dari, ke, alasan, created_at")
        .eq("kasus_id", id)
        .order("created_at", { ascending: true }),
      admin
        .from("laporan")
        .select("id, sekolah_id, kategori, gejala, jumlah_terdampak")
        .eq("kasus_id", id)
        .eq("duplikat", false),
    ]);

    const lapList = laporanRows ?? [];
    const lapIds = lapList.map((l) => String(l.id));
    let fotoPublik: Array<{ id: string; url: string }> = [];

    if (lapIds.length > 0) {
      const { data: buktiDisetujui } = await admin
        .from("laporan_bukti")
        .select("id, path_public")
        .in("laporan_id", lapIds)
        .eq("moderasi", "disetujui")
        .eq("jenis", "foto")
        .not("path_public", "is", null);

      fotoPublik = (buktiDisetujui ?? []).map((b) => ({
        id: String(b.id),
        url: admin.storage
          .from("bukti-public")
          .getPublicUrl(String(b.path_public)).data.publicUrl,
      }));
    }

    const kategoriSet = new Set<KategoriLaporan>();
    const gejalaSet = new Set<string>();
    const sekolahSet = new Set<string>();
    let totalTerdampak = 0;

    for (const l of lapList) {
      if (l.sekolah_id) sekolahSet.add(String(l.sekolah_id));
      for (const k of (l.kategori as KategoriLaporan[]) ?? []) kategoriSet.add(k);
      for (const g of (l.gejala as string[]) ?? []) gejalaSet.add(g);
      totalTerdampak += Number(l.jumlah_terdampak ?? 0);
    }

    return {
      found: true,
      data: {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: false,
        kasus: {
          id: String(kasus.id),
          level: kasus.level as KasusDetailData["kasus"]["level"],
          jumlah_laporan: Number(kasus.jumlah_laporan ?? 0),
          pelapor_independen: Number(kasus.pelapor_independen ?? 0),
          dibuka_at: String(kasus.dibuka_at),
          terakhir_laporan_at: String(kasus.terakhir_laporan_at),
          ditutup_at: kasus.ditutup_at ? String(kasus.ditutup_at) : null,
          hasil_akhir: kasus.hasil_akhir ? String(kasus.hasil_akhir) : null,
          ringkasan_tindak_lanjut: kasus.ringkasan_tindak_lanjut
            ? String(kasus.ringkasan_tindak_lanjut)
            : null,
          kecamatan: sppgObj.kecamatan,
          jumlah_sekolah_terdampak: sekolahSet.size,
          sppg: bolehTampilSppg
            ? {
                id: sppgObj.id,
                kode: sppgObj.kode,
                nama: sppgObj.nama,
                alamat: sppgObj.alamat,
                kecamatan: sppgObj.kecamatan,
                slhs_status: sppgObj.slhs_status,
                skor_kepercayaan: sppgObj.skor_kepercayaan,
                is_simulasi: sppgObj.is_simulasi,
              }
            : null,
          ringkasan_agregat: {
            kategori: Array.from(kategoriSet),
            gejala: Array.from(gejalaSet),
            estimasi_terdampak_dilaporkan: totalTerdampak,
          },
        },
        foto_termoderasi: fotoPublik,
        tanggapan_sppg: (tanggapanRows ?? []) as TanggapanSppgPublic[],
        hasil_lab:
          kasus.level === "terkonfirmasi" || kasus.level === "selesai"
            ? ((labRows ?? []) as HasilLabRingkas[])
            : [],
        timeline: (timelineRows ?? []) as TimelineLogItem[],
      },
    };
  } catch {
    const fallback = buildFallbackKasusMap().get(id);
    if (fallback) {
      return { found: true, data: fallback };
    }
    return {
      found: false,
      message: "Gagal memuat detail kasus.",
    };
  }
}
