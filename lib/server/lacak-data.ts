import "server-only";
import {
  KODE_LACAK_REGEX,
  type HasilLabRingkas,
  type LacakData,
  type LacakKasusInfo,
  type LacakLookupResult,
  type TanggapanSppgPublic,
  type TimelineLogItem,
} from "@/lib/lacak-types";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  KategoriLaporan,
  LevelKasus,
  TingkatLaporan,
} from "@/lib/supabase/types";

export interface ContohKodeSimulasi {
  kode: string;
  label_status: string;
  tone: "warning" | "danger" | "signal" | "primary";
  ringkasan: string;
}

export const CONTOH_KODE_SIMULASI: ContohKodeSimulasi[] = [
  {
    kode: "CD-2612-0142",
    label_status: "Waspada",
    tone: "warning",
    ringkasan: "Tembalang · Sudah ada Hak Jawab SPPG",
  },
  {
    kode: "CD-2612-0144",
    label_status: "Terkonfirmasi lab",
    tone: "danger",
    ringkasan: "Banyumanik · Ada hasil uji laboratorium",
  },
  {
    kode: "CD-2612-0146",
    label_status: "Sedang dicek",
    tone: "signal",
    ringkasan: "Pedurungan · Nama dapur masih disembunyikan",
  },
  {
    kode: "CD-2612-0150",
    label_status: "Apresiasi",
    tone: "primary",
    ringkasan: "Semarang Tengah · Laporan menu baik",
  },
];

function hasSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

function buildFallbackMap(): Map<string, LacakData> {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();

  const kasusWaspada: LacakKasusInfo = {
    id: "33333333-3333-4333-8333-333333333301",
    level: "waspada",
    jumlah_laporan: 2,
    dibuka_at: hoursAgo(8),
    ditutup_at: null,
    hasil_akhir: null,
    ringkasan_tindak_lanjut:
      "Sampel makanan telah diambil sanitarian untuk pemeriksaan laboratorium.",
    kecamatan: "Tembalang",
    sppg_id: "11111111-1111-4111-8111-111111111101",
    sppg_nama: "[Simulasi] Dapur SPPG Tembalang 01",
    is_simulasi: true,
  };

  const timelineWaspada: TimelineLogItem[] = [
    {
      id: "log-142-1",
      aktor_peran: null,
      aksi: "laporan_diterima",
      dari: null,
      ke: "masuk",
      alasan: "Laporan awal diterima sistem (Data Simulasi).",
      created_at: hoursAgo(8),
    },
    {
      id: "log-142-2",
      aktor_peran: null,
      aksi: "naik_level",
      dari: "masuk",
      ke: "sinyal",
      alasan:
        "Skor 24 jam mencapai 4.25 dari 2 pelapor independen. Peringatan dikirim ke sekolah terkait.",
      created_at: hoursAgo(6),
    },
    {
      id: "log-142-3",
      aktor_peran: "guru",
      aksi: "konfirmasi",
      dari: "sinyal",
      ke: "sinyal",
      alasan: "Dikonfirmasi oleh guru terverifikasi.",
      created_at: hoursAgo(5.5),
    },
    {
      id: "log-142-4",
      aktor_peran: "admin",
      aksi: "naik_level",
      dari: "sinyal",
      ke: "waspada",
      alasan:
        "Konfirmasi sekolah diverifikasi admin; kasus berstatus Waspada dan sedang diselidiki.",
      created_at: hoursAgo(5),
    },
    {
      id: "log-142-5",
      aktor_peran: "sppg",
      aksi: "hak_jawab",
      dari: "waspada",
      ke: "waspada",
      alasan: "Dapur SPPG mengirimkan tanggapan hak jawab.",
      created_at: hoursAgo(4),
    },
  ];

  const tanggapanTembalang: TanggapanSppgPublic[] = [
    {
      id: "77777777-7777-4777-8777-777777777701",
      isi: "[Data Simulasi] Kami telah menahan batch distribusi siang, menyerahkan sampel retain ke Puskesmas Tembalang, dan melakukan pengecekan ulang suhu penyimpanan.",
      lampiran: [],
      created_at: hoursAgo(4),
    },
  ];

  const kasusTerkonfirmasi: LacakKasusInfo = {
    id: "33333333-3333-4333-8333-333333333302",
    level: "terkonfirmasi",
    jumlah_laporan: 3,
    dibuka_at: hoursAgo(36),
    ditutup_at: null,
    hasil_akhir: "terbukti",
    ringkasan_tindak_lanjut:
      "Operasional sementara dihentikan untuk audit sanitasi menyeluruh (Simulasi).",
    kecamatan: "Banyumanik",
    sppg_id: "11111111-1111-4111-8111-111111111102",
    sppg_nama: "[Simulasi] Dapur SPPG Banyumanik 01",
    is_simulasi: true,
  };

  const timelineTerkonfirmasi: TimelineLogItem[] = [
    {
      id: "log-144-1",
      aktor_peran: null,
      aksi: "laporan_diterima",
      dari: null,
      ke: "masuk",
      alasan: "Laporan dan bukti medis awal diterima sistem.",
      created_at: hoursAgo(36),
    },
    {
      id: "log-144-2",
      aktor_peran: null,
      aksi: "naik_level",
      dari: "masuk",
      ke: "sinyal",
      alasan: "Ambang skor klaster terpenuhi.",
      created_at: hoursAgo(29),
    },
    {
      id: "log-144-3",
      aktor_peran: "puskesmas",
      aksi: "konfirmasi",
      dari: "sinyal",
      ke: "waspada",
      alasan: "Sanitarian Puskesmas memeriksa pasien dan mengambil sampel makanan.",
      created_at: hoursAgo(27),
    },
    {
      id: "log-144-4",
      aktor_peran: "puskesmas",
      aksi: "hasil_lab",
      dari: "waspada",
      ke: "terkonfirmasi",
      alasan: "Hasil laboratorium sampel menunjukkan cemaran positif (Data Simulasi).",
      created_at: hoursAgo(20),
    },
  ];

  const labBanyumanik: HasilLabRingkas[] = [
    {
      id: "66666666-6666-4666-8666-666666666601",
      positif: true,
      ringkasan:
        "[Data Simulasi] Positif cemaran Bacillus cereus melebihi ambang batas aman pada sampel nasi kotak.",
      is_simulasi: true,
      created_at: hoursAgo(20),
    },
  ];

  // Level 'sinyal': WAJIB sembunyikan sppg_id & sppg_nama
  const kasusSinyal: LacakKasusInfo = {
    id: "33333333-3333-4333-8333-333333333303",
    level: "sinyal",
    jumlah_laporan: 2,
    dibuka_at: hoursAgo(5),
    ditutup_at: null,
    hasil_akhir: null,
    ringkasan_tindak_lanjut: null,
    kecamatan: "Pedurungan",
    sppg_id: null,
    sppg_nama: "Disembunyikan hingga terverifikasi",
    is_simulasi: true,
  };

  const timelineSinyal: TimelineLogItem[] = [
    {
      id: "log-146-1",
      aktor_peran: null,
      aksi: "laporan_diterima",
      dari: null,
      ke: "masuk",
      alasan: "Laporan diterima sistem dan masuk antrean pemantauan.",
      created_at: hoursAgo(5),
    },
    {
      id: "log-146-2",
      aktor_peran: null,
      aksi: "naik_level",
      dari: "masuk",
      ke: "sinyal",
      alasan:
        "Skor 24 jam mencapai 3.5 dari 2 pelapor independen. Peringatan pemeriksaan dikirim ke sekolah terkait.",
      created_at: hoursAgo(3),
    },
  ];

  const kasusMasuk: LacakKasusInfo = {
    id: "33333333-3333-4333-8333-333333333304",
    level: "masuk",
    jumlah_laporan: 1,
    dibuka_at: hoursAgo(2),
    ditutup_at: null,
    hasil_akhir: null,
    ringkasan_tindak_lanjut: null,
    kecamatan: "Candisari",
    sppg_id: null,
    sppg_nama: "Disembunyikan hingga terverifikasi",
    is_simulasi: true,
  };

  const kasusSelesai: LacakKasusInfo = {
    id: "33333333-3333-4333-8333-333333333305",
    level: "selesai",
    jumlah_laporan: 2,
    dibuka_at: hoursAgo(120),
    ditutup_at: hoursAgo(96),
    hasil_akhir: "tidak_terbukti",
    ringkasan_tindak_lanjut:
      "Uji laboratorium sampel makanan negatif cemaran bakteri; keluhan berasal dari faktor non-pangan MBG (Simulasi).",
    kecamatan: "Semarang Tengah",
    sppg_id: "11111111-1111-4111-8111-111111111105",
    sppg_nama: "[Simulasi] Dapur SPPG Semarang Tengah 01",
    is_simulasi: true,
  };

  const entries: Array<[string, LacakData]> = [
    [
      "CD-2612-0142",
      {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: true,
        laporan: {
          kode_lacak: "CD-2612-0142",
          tingkat: "darurat",
          kategori: ["gejala"],
          waktu_makan: hoursAgo(9),
          dikirim_at: hoursAgo(8),
          kecamatan: "Tembalang",
        },
        kasus: kasusWaspada,
        tanggapan_sppg: tanggapanTembalang,
        hasil_lab: [],
        timeline: timelineWaspada,
      },
    ],
    [
      "CD-2612-0143",
      {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: true,
        laporan: {
          kode_lacak: "CD-2612-0143",
          tingkat: "darurat",
          kategori: ["gejala", "basi"],
          waktu_makan: hoursAgo(8),
          dikirim_at: hoursAgo(6),
          kecamatan: "Tembalang",
        },
        kasus: kasusWaspada,
        tanggapan_sppg: tanggapanTembalang,
        hasil_lab: [],
        timeline: timelineWaspada,
      },
    ],
    [
      "CD-2612-0144",
      {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: true,
        laporan: {
          kode_lacak: "CD-2612-0144",
          tingkat: "darurat",
          kategori: ["gejala"],
          waktu_makan: hoursAgo(38),
          dikirim_at: hoursAgo(36),
          kecamatan: "Banyumanik",
        },
        kasus: kasusTerkonfirmasi,
        tanggapan_sppg: [],
        hasil_lab: labBanyumanik,
        timeline: timelineTerkonfirmasi,
      },
    ],
    [
      "CD-2612-0145",
      {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: true,
        laporan: {
          kode_lacak: "CD-2612-0145",
          tingkat: "darurat",
          kategori: ["gejala", "basi"],
          waktu_makan: hoursAgo(31),
          dikirim_at: hoursAgo(29),
          kecamatan: "Banyumanik",
        },
        kasus: kasusTerkonfirmasi,
        tanggapan_sppg: [],
        hasil_lab: labBanyumanik,
        timeline: timelineTerkonfirmasi,
      },
    ],
    [
      "CD-2612-0146",
      {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: true,
        laporan: {
          kode_lacak: "CD-2612-0146",
          tingkat: "darurat",
          kategori: ["gejala"],
          waktu_makan: hoursAgo(6),
          dikirim_at: hoursAgo(5),
          kecamatan: "Pedurungan",
        },
        kasus: kasusSinyal,
        tanggapan_sppg: [],
        hasil_lab: [],
        timeline: timelineSinyal,
      },
    ],
    [
      "CD-2612-0147",
      {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: true,
        laporan: {
          kode_lacak: "CD-2612-0147",
          tingkat: "darurat",
          kategori: ["gejala"],
          waktu_makan: hoursAgo(4),
          dikirim_at: hoursAgo(3),
          kecamatan: "Pedurungan",
        },
        kasus: kasusSinyal,
        tanggapan_sppg: [],
        hasil_lab: [],
        timeline: timelineSinyal,
      },
    ],
    [
      "CD-2612-0148",
      {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: true,
        laporan: {
          kode_lacak: "CD-2612-0148",
          tingkat: "kualitas",
          kategori: ["kotor"],
          waktu_makan: hoursAgo(3),
          dikirim_at: hoursAgo(2),
          kecamatan: "Candisari",
        },
        kasus: kasusMasuk,
        tanggapan_sppg: [],
        hasil_lab: [],
        timeline: [
          {
            id: "log-148-1",
            aktor_peran: null,
            aksi: "laporan_diterima",
            dari: null,
            ke: "masuk",
            alasan: "Laporan diterima sistem dan masuk antrean pemantauan.",
            created_at: hoursAgo(2),
          },
        ],
      },
    ],
    [
      "CD-2612-0149",
      {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: true,
        laporan: {
          kode_lacak: "CD-2612-0149",
          tingkat: "apresiasi",
          kategori: ["menu_enak", "dapur_bersih"],
          waktu_makan: hoursAgo(50),
          dikirim_at: hoursAgo(49),
          kecamatan: "Tembalang",
        },
        kasus: null,
        tanggapan_sppg: [],
        hasil_lab: [],
        timeline: [
          {
            id: "log-149-1",
            aktor_peran: null,
            aksi: "laporan_diterima",
            dari: null,
            ke: "apresiasi",
            alasan: "Apresiasi pengguna diterima sistem.",
            created_at: hoursAgo(49),
          },
        ],
      },
    ],
    [
      "CD-2612-0150",
      {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: true,
        laporan: {
          kode_lacak: "CD-2612-0150",
          tingkat: "apresiasi",
          kategori: ["menu_enak", "dapur_bersih"],
          waktu_makan: hoursAgo(20),
          dikirim_at: hoursAgo(19),
          kecamatan: "Semarang Tengah",
        },
        kasus: null,
        tanggapan_sppg: [],
        hasil_lab: [],
        timeline: [
          {
            id: "log-150-1",
            aktor_peran: null,
            aksi: "laporan_diterima",
            dari: null,
            ke: "apresiasi",
            alasan: "Apresiasi pengguna diterima sistem.",
            created_at: hoursAgo(19),
          },
        ],
      },
    ],
    [
      "CD-2612-0151",
      {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: true,
        laporan: {
          kode_lacak: "CD-2612-0151",
          tingkat: "darurat",
          kategori: ["gejala"],
          waktu_makan: hoursAgo(121),
          dikirim_at: hoursAgo(120),
          kecamatan: "Semarang Tengah",
        },
        kasus: kasusSelesai,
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
            id: "log-151-1",
            aktor_peran: null,
            aksi: "laporan_diterima",
            dari: null,
            ke: "masuk",
            alasan: "Laporan diterima sistem.",
            created_at: hoursAgo(120),
          },
          {
            id: "log-151-2",
            aktor_peran: null,
            aksi: "naik_level",
            dari: "masuk",
            ke: "sinyal",
            alasan: "Klaster 24 jam terpenuhi.",
            created_at: hoursAgo(118),
          },
          {
            id: "log-151-3",
            aktor_peran: "admin",
            aksi: "naik_level",
            dari: "sinyal",
            ke: "waspada",
            alasan: "Diverifikasi untuk pemeriksaan sampel oleh Puskesmas.",
            created_at: hoursAgo(115),
          },
          {
            id: "log-151-4",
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
 * Mengambil status dan timeline publik berdasarkan kode lacak tanpa data pribadi pelapor.
 * Nama dapur hanya ditampilkan bila level kasus >= 'waspada'.
 */
export async function getLacakByKode(rawKode: string): Promise<LacakLookupResult> {
  const kodeNormalized = decodeURIComponent(rawKode).trim().toUpperCase();

  if (!KODE_LACAK_REGEX.test(kodeNormalized)) {
    return {
      found: false,
      kode: kodeNormalized,
      message:
        "Format kode lacak tidak valid. Contoh kode yang benar: CD-2612-0142.",
    };
  }

  if (!hasSupabaseEnv()) {
    const match = buildFallbackMap().get(kodeNormalized);
    if (!match) {
      return {
        found: false,
        kode: kodeNormalized,
        message:
          "Kode lacak tidak ditemukan. Pastikan kode yang dimasukkan sudah benar.",
      };
    }
    return { found: true, data: match };
  }

  try {
    const admin = createAdminClient();
    const { data: laporan, error } = await admin
      .from("laporan")
      .select(
        "id, kode_lacak, kasus_id, tingkat, kategori, waktu_makan, created_at, sekolah:sekolah_id (kecamatan)",
      )
      .eq("kode_lacak", kodeNormalized)
      .maybeSingle();

    if (error || !laporan) {
      return {
        found: false,
        kode: kodeNormalized,
        message:
          "Kode lacak tidak ditemukan. Pastikan kode yang dimasukkan sudah benar.",
      };
    }

    let kasusInfo: LacakKasusInfo | null = null;
    let timeline: TimelineLogItem[] = [];
    let tanggapanDapur: TanggapanSppgPublic[] = [];
    let hasilLabRingkas: HasilLabRingkas[] = [];

    if (laporan.kasus_id) {
      const { data: kasus } = await admin
        .from("kasus")
        .select(
          "id, level, jumlah_laporan, dibuka_at, ditutup_at, hasil_akhir, ringkasan_tindak_lanjut, sppg:sppg_id (id, nama, kecamatan, is_simulasi)",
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
          nama: string;
          kecamatan: string;
          is_simulasi: boolean;
        } | null;

        kasusInfo = {
          id: String(kasus.id),
          level: kasus.level as LevelKasus,
          jumlah_laporan: Number(kasus.jumlah_laporan ?? 0),
          dibuka_at: String(kasus.dibuka_at),
          ditutup_at: kasus.ditutup_at ? String(kasus.ditutup_at) : null,
          hasil_akhir: kasus.hasil_akhir ? String(kasus.hasil_akhir) : null,
          ringkasan_tindak_lanjut: kasus.ringkasan_tindak_lanjut
            ? String(kasus.ringkasan_tindak_lanjut)
            : null,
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

        timeline = (logs ?? []) as TimelineLogItem[];

        if (bolehTampilNamaDapur || kasus.level === "sinyal") {
          const { data: tanggapan } = await admin
            .from("tanggapan_sppg")
            .select("id, isi, lampiran, created_at")
            .eq("kasus_id", kasus.id)
            .eq("disembunyikan", false)
            .order("created_at", { ascending: false });

          tanggapanDapur = (tanggapan ?? []) as TanggapanSppgPublic[];
        }

        if (kasus.level === "terkonfirmasi" || kasus.level === "selesai") {
          const { data: labs } = await admin
            .from("hasil_lab")
            .select("id, positif, ringkasan, is_simulasi, created_at")
            .eq("kasus_id", kasus.id)
            .order("created_at", { ascending: false });

          hasilLabRingkas = (labs ?? []) as HasilLabRingkas[];
        }
      }
    } else {
      const { data: logs } = await admin
        .from("v_status_log_publik")
        .select("id, aktor_peran, aksi, dari, ke, alasan, created_at")
        .eq("laporan_id", laporan.id)
        .order("created_at", { ascending: true });

      timeline = (logs ?? []) as TimelineLogItem[];
    }

    const sekolahObj = laporan.sekolah as unknown as { kecamatan: string } | null;

    return {
      found: true,
      data: {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: false,
        laporan: {
          kode_lacak: String(laporan.kode_lacak),
          tingkat: laporan.tingkat as TingkatLaporan,
          kategori: (laporan.kategori as KategoriLaporan[]) ?? [],
          waktu_makan: String(laporan.waktu_makan),
          dikirim_at: String(laporan.created_at),
          kecamatan: sekolahObj?.kecamatan ?? null,
        },
        kasus: kasusInfo,
        tanggapan_sppg: tanggapanDapur,
        hasil_lab: hasilLabRingkas,
        timeline,
      },
    };
  } catch {
    const fallback = buildFallbackMap().get(kodeNormalized);
    if (fallback) {
      return { found: true, data: fallback };
    }
    return {
      found: false,
      kode: kodeNormalized,
      message: "Terjadi gangguan saat memuat kode lacak. Silakan coba lagi.",
    };
  }
}
