import "server-only";
import { formatSlhsLabel, labelSkorKepercayaan } from "@/lib/format";
import type {
  SppgBadgeItem,
  SppgKasusRiwayatItem,
  SppgLookupResult,
  SppgProfilData,
  SppgSekolahItem,
  SppgTanggapanRiwayatItem,
  SppgTrenMingguItem,
} from "@/lib/sppg-types";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SlhsStatus } from "@/lib/supabase/types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function hasSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

function formatLabelMinggu(ms: number): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
  }).format(new Date(ms));
}

function buildWeekBuckets(
  laporanRows: Array<{ tingkat: string; created_at: string }>,
): SppgTrenMingguItem[] {
  const nowMs = Date.now();
  const batas56HariMs = nowMs - 56 * 24 * 3600_000;

  return Array.from({ length: 8 }, (_, idx) => {
    const startMs = batas56HariMs + idx * 7 * 24 * 3600_000;
    const endMs = startMs + 7 * 24 * 3600_000;
    let keluhan = 0;
    let apresiasi = 0;
    for (const l of laporanRows) {
      const t = new Date(l.created_at).getTime();
      if (t >= startMs && t < endMs) {
        if (l.tingkat === "apresiasi") apresiasi += 1;
        else keluhan += 1;
      }
    }
    return {
      minggu: `M${idx + 1} (${formatLabelMinggu(startMs)})`,
      keluhan,
      apresiasi,
    };
  });
}

function buildSppgBadges({
  slhsStatus,
  slhsBerlaku,
  tanpaInsiden90Hari,
  responsCepat,
  apresiasi30Hari,
}: {
  slhsStatus: SlhsStatus;
  slhsBerlaku: string | null;
  tanpaInsiden90Hari: boolean;
  responsCepat: boolean;
  apresiasi30Hari: number;
}): SppgBadgeItem[] {
  const badges: SppgBadgeItem[] = [
    {
      kind: "slhs",
      label: formatSlhsLabel(slhsStatus, slhsBerlaku),
      tone: slhsStatus === "aktif" ? "primary" : "warning",
    },
  ];

  if (tanpaInsiden90Hari) {
    badges.push({
      kind: "insiden_90",
      label: "Tanpa insiden terverifikasi 90 hari",
      tone: "primary",
    });
  }

  if (responsCepat) {
    badges.push({
      kind: "respons",
      label: "Respons < 24 jam",
      tone: "neutral",
    });
  }

  if (apresiasi30Hari > 0) {
    badges.push({
      kind: "apresiasi",
      label: `${apresiasi30Hari} apresiasi bulan ini`,
      tone: "primary",
    });
  }

  return badges;
}

function buildFallbackSppgMap(): Map<string, SppgProfilData> {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();

  const weekLabels = Array.from({ length: 8 }, (_, idx) => {
    const startMs = now - 56 * 24 * 3600_000 + idx * 7 * 24 * 3600_000;
    return `M${idx + 1} (${formatLabelMinggu(startMs)})`;
  });

  const makeTren = (points: Array<[number, number]>): SppgTrenMingguItem[] =>
    weekLabels.map((minggu, idx) => ({
      minggu,
      keluhan: points[idx]?.[0] ?? 0,
      apresiasi: points[idx]?.[1] ?? 0,
    }));

  const seeds: Array<{
    id: string;
    kode: string;
    nama: string;
    alamat: string;
    kecamatan: string;
    slhs_status: SlhsStatus;
    slhs_berlaku: string | null;
    skor: number;
    level: "aman" | "waspada" | "terkonfirmasi";
    tanpaInsiden90: boolean;
    responsCepat: boolean;
    apresiasi30: number;
    sekolah: SppgSekolahItem[];
    kasus: SppgKasusRiwayatItem[];
    tanggapan: SppgTanggapanRiwayatItem[];
    tren: SppgTrenMingguItem[];
  }> = [
    {
      id: "11111111-1111-4111-8111-111111111101",
      kode: "SPPG-SMG-01",
      nama: "[Simulasi] Dapur SPPG Tembalang 01",
      alamat: "Jl. Prof. Soedarto No. 10, Tembalang (Data Simulasi)",
      kecamatan: "Tembalang",
      slhs_status: "aktif",
      slhs_berlaku: "2027-06-30",
      skor: 82,
      level: "waspada",
      tanpaInsiden90: false,
      responsCepat: true,
      apresiasi30: 1,
      sekolah: [
        { id: "22222222-2222-4222-8222-222222222201", npsn: "99000101", nama: "SDN 01 Tembalang (Simulasi)", jenjang: "SD", kecamatan: "Tembalang", terverifikasi: true, is_simulasi: true },
        { id: "22222222-2222-4222-8222-222222222202", npsn: "99000102", nama: "SDN 02 Tembalang (Simulasi)", jenjang: "SD", kecamatan: "Tembalang", terverifikasi: true, is_simulasi: true },
        { id: "22222222-2222-4222-8222-222222222203", npsn: "99000103", nama: "SMPN 01 Tembalang (Simulasi)", jenjang: "SMP", kecamatan: "Tembalang", terverifikasi: true, is_simulasi: true },
      ],
      kasus: [
        {
          id: "33333333-3333-4333-8333-333333333301",
          level: "waspada",
          jumlah_laporan: 2,
          dibuka_at: hoursAgo(8),
          ditutup_at: null,
          hasil_akhir: null,
          ringkasan_tindak_lanjut:
            "Sampel makanan telah diambil sanitarian untuk pemeriksaan laboratorium.",
        },
      ],
      tanggapan: [
        {
          id: "77777777-7777-4777-8777-777777777701",
          kasus_id: "33333333-3333-4333-8333-333333333301",
          isi: "[Data Simulasi] Kami telah menahan batch distribusi siang, menyerahkan sampel retain ke Puskesmas Tembalang, dan melakukan pengecekan ulang suhu penyimpanan.",
          lampiran: [],
          created_at: hoursAgo(4),
        },
      ],
      tren: makeTren([[0, 2], [0, 1], [0, 2], [0, 1], [0, 2], [0, 1], [0, 1], [2, 1]]),
    },
    {
      id: "11111111-1111-4111-8111-111111111102",
      kode: "SPPG-SMG-02",
      nama: "[Simulasi] Dapur SPPG Banyumanik 01",
      alamat: "Jl. Setiabudi No. 45, Banyumanik (Data Simulasi)",
      kecamatan: "Banyumanik",
      slhs_status: "tidak_ada",
      slhs_berlaku: null,
      skor: 30,
      level: "terkonfirmasi",
      tanpaInsiden90: false,
      responsCepat: false,
      apresiasi30: 0,
      sekolah: [
        { id: "22222222-2222-4222-8222-222222222204", npsn: "99000201", nama: "SDN 01 Banyumanik (Simulasi)", jenjang: "SD", kecamatan: "Banyumanik", terverifikasi: true, is_simulasi: true },
        { id: "22222222-2222-4222-8222-222222222205", npsn: "99000202", nama: "SMPN 02 Banyumanik (Simulasi)", jenjang: "SMP", kecamatan: "Banyumanik", terverifikasi: true, is_simulasi: true },
      ],
      kasus: [
        {
          id: "33333333-3333-4333-8333-333333333302",
          level: "terkonfirmasi",
          jumlah_laporan: 3,
          dibuka_at: hoursAgo(36),
          ditutup_at: null,
          hasil_akhir: "terbukti",
          ringkasan_tindak_lanjut:
            "Operasional sementara dihentikan untuk audit sanitasi menyeluruh (Simulasi).",
        },
      ],
      tanggapan: [],
      tren: makeTren([[0, 1], [0, 0], [1, 0], [0, 1], [0, 0], [1, 0], [0, 0], [3, 0]]),
    },
    {
      // Catatan privasi: SPPG-03 memiliki kasus 'sinyal' yang belum terverifikasi,
      // sehingga di profil publik tetap berstatus 'aman' dan riwayat_kasus kosong.
      id: "11111111-1111-4111-8111-111111111103",
      kode: "SPPG-SMG-03",
      nama: "[Simulasi] Dapur SPPG Pedurungan 01",
      alamat: "Jl. Majapahit No. 88, Pedurungan (Data Simulasi)",
      kecamatan: "Pedurungan",
      slhs_status: "segera_berakhir",
      slhs_berlaku: "2026-12-24",
      skor: 75,
      level: "aman",
      tanpaInsiden90: true,
      responsCepat: true,
      apresiasi30: 0,
      sekolah: [
        { id: "22222222-2222-4222-8222-222222222206", npsn: "99000301", nama: "SDN 01 Pedurungan (Simulasi)", jenjang: "SD", kecamatan: "Pedurungan", terverifikasi: true, is_simulasi: true },
        { id: "22222222-2222-4222-8222-222222222207", npsn: "99000302", nama: "SDN 02 Pedurungan (Simulasi)", jenjang: "SD", kecamatan: "Pedurungan", terverifikasi: true, is_simulasi: true },
      ],
      kasus: [],
      tanggapan: [],
      tren: makeTren([[0, 1], [0, 1], [0, 0], [0, 1], [0, 1], [0, 0], [0, 1], [0, 0]]),
    },
    {
      id: "11111111-1111-4111-8111-111111111104",
      kode: "SPPG-SMG-04",
      nama: "[Simulasi] Dapur SPPG Candisari 01",
      alamat: "Jl. Sultan Agung No. 22, Candisari (Data Simulasi)",
      kecamatan: "Candisari",
      slhs_status: "aktif",
      slhs_berlaku: "2027-09-15",
      skor: 93,
      level: "aman",
      tanpaInsiden90: true,
      responsCepat: true,
      apresiasi30: 0,
      sekolah: [
        { id: "22222222-2222-4222-8222-222222222208", npsn: "99000401", nama: "SDN 01 Candisari (Simulasi)", jenjang: "SD", kecamatan: "Candisari", terverifikasi: true, is_simulasi: true },
        { id: "22222222-2222-4222-8222-222222222209", npsn: "99000402", nama: "SMPN 05 Candisari (Simulasi)", jenjang: "SMP", kecamatan: "Candisari", terverifikasi: true, is_simulasi: true },
      ],
      kasus: [],
      tanggapan: [],
      tren: makeTren([[0, 1], [0, 2], [0, 1], [0, 1], [0, 2], [0, 1], [0, 1], [0, 2]]),
    },
    {
      id: "11111111-1111-4111-8111-111111111105",
      kode: "SPPG-SMG-05",
      nama: "[Simulasi] Dapur SPPG Semarang Tengah 01",
      alamat: "Jl. Pemuda No. 14, Semarang Tengah (Data Simulasi)",
      kecamatan: "Semarang Tengah",
      slhs_status: "aktif",
      slhs_berlaku: "2027-08-01",
      skor: 95,
      level: "aman",
      tanpaInsiden90: true,
      responsCepat: true,
      apresiasi30: 1,
      sekolah: [
        { id: "22222222-2222-4222-8222-222222222210", npsn: "99000501", nama: "SMAN 01 Semarang Tengah (Simulasi)", jenjang: "SMA", kecamatan: "Semarang Tengah", terverifikasi: true, is_simulasi: true },
        { id: "22222222-2222-4222-8222-222222222211", npsn: "99000502", nama: "SDN 03 Semarang Tengah (Simulasi)", jenjang: "SD", kecamatan: "Semarang Tengah", terverifikasi: true, is_simulasi: true },
      ],
      kasus: [
        {
          id: "33333333-3333-4333-8333-333333333305",
          level: "selesai",
          jumlah_laporan: 2,
          dibuka_at: hoursAgo(120),
          ditutup_at: hoursAgo(96),
          hasil_akhir: "tidak_terbukti",
          ringkasan_tindak_lanjut:
            "Uji laboratorium sampel makanan negatif cemaran bakteri; keluhan berasal dari faktor non-pangan MBG (Simulasi).",
        },
      ],
      tanggapan: [],
      tren: makeTren([[0, 2], [0, 1], [0, 2], [0, 2], [0, 1], [0, 3], [2, 1], [0, 2]]),
    },
    {
      id: "11111111-1111-4111-8111-111111111106",
      kode: "SPPG-SMG-06",
      nama: "[Simulasi] Dapur SPPG Ngaliyan 01",
      alamat: "Jl. Prof. Hamka No. 31, Ngaliyan (Data Simulasi)",
      kecamatan: "Ngaliyan",
      slhs_status: "kedaluwarsa",
      slhs_berlaku: "2026-09-01",
      skor: 52,
      level: "aman",
      tanpaInsiden90: true,
      responsCepat: true,
      apresiasi30: 0,
      sekolah: [
        { id: "22222222-2222-4222-8222-222222222212", npsn: "99000601", nama: "SMKN 01 Ngaliyan (Simulasi)", jenjang: "SMK", kecamatan: "Ngaliyan", terverifikasi: true, is_simulasi: true },
        { id: "22222222-2222-4222-8222-222222222213", npsn: "99000602", nama: "SDN 02 Ngaliyan (Simulasi)", jenjang: "SD", kecamatan: "Ngaliyan", terverifikasi: true, is_simulasi: true },
      ],
      kasus: [],
      tanggapan: [],
      tren: makeTren([[0, 0], [0, 1], [0, 0], [0, 0], [0, 1], [0, 0], [0, 1], [0, 0]]),
    },
    {
      id: "11111111-1111-4111-8111-111111111107",
      kode: "SPPG-SMG-07",
      nama: "[Simulasi] Dapur SPPG Tembalang 02",
      alamat: "Jl. Tirto Agung No. 9, Tembalang (Data Simulasi)",
      kecamatan: "Tembalang",
      slhs_status: "aktif",
      slhs_berlaku: "2027-11-20",
      skor: 94,
      level: "aman",
      tanpaInsiden90: true,
      responsCepat: true,
      apresiasi30: 0,
      sekolah: [
        { id: "22222222-2222-4222-8222-222222222214", npsn: "99000701", nama: "SDN 04 Tembalang (Simulasi)", jenjang: "SD", kecamatan: "Tembalang", terverifikasi: true, is_simulasi: true },
      ],
      kasus: [],
      tanggapan: [],
      tren: makeTren([[0, 1], [0, 1], [0, 2], [0, 1], [0, 1], [0, 2], [0, 1], [0, 1]]),
    },
    {
      id: "11111111-1111-4111-8111-111111111108",
      kode: "SPPG-SMG-08",
      nama: "[Simulasi] Dapur SPPG Pedurungan 02",
      alamat: "Jl. Supriyadi No. 17, Pedurungan (Data Simulasi)",
      kecamatan: "Pedurungan",
      slhs_status: "aktif",
      slhs_berlaku: "2027-05-10",
      skor: 91,
      level: "aman",
      tanpaInsiden90: true,
      responsCepat: true,
      apresiasi30: 0,
      sekolah: [
        { id: "22222222-2222-4222-8222-222222222215", npsn: "99000801", nama: "SDN 03 Pedurungan (Simulasi)", jenjang: "SD", kecamatan: "Pedurungan", terverifikasi: true, is_simulasi: true },
        { id: "22222222-2222-4222-8222-222222222216", npsn: "99000802", nama: "SMPN 04 Pedurungan (Simulasi)", jenjang: "SMP", kecamatan: "Pedurungan", terverifikasi: false, is_simulasi: true },
      ],
      kasus: [],
      tanggapan: [],
      tren: makeTren([[0, 1], [0, 1], [0, 1], [0, 2], [0, 1], [0, 1], [0, 1], [0, 1]]),
    },
  ];

  const map = new Map<string, SppgProfilData>();
  for (const s of seeds) {
    map.set(s.id, {
      label_data: "Data simulasi OmpiCare",
      mode_simulasi_lokal: true,
      sppg: {
        id: s.id,
        kode: s.kode,
        nama: s.nama,
        alamat: s.alamat,
        kecamatan: s.kecamatan,
        slhs_status: s.slhs_status,
        slhs_berlaku: s.slhs_berlaku,
        skor_kepercayaan: s.skor,
        label_kepercayaan: labelSkorKepercayaan(s.skor),
        level_saat_ini: s.level,
        badges: buildSppgBadges({
          slhsStatus: s.slhs_status,
          slhsBerlaku: s.slhs_berlaku,
          tanpaInsiden90Hari: s.tanpaInsiden90,
          responsCepat: s.responsCepat,
          apresiasi30Hari: s.apresiasi30,
        }),
        is_simulasi: true,
      },
      sekolah_dilayani: s.sekolah,
      riwayat_kasus: s.kasus,
      tanggapan_dapur: s.tanggapan,
      tren_8_minggu: s.tren,
    });
  }
  return map;
}

/**
 * Mengambil profil publik dapur SPPG untuk /sppg/[id].
 * Hanya menampilkan kasus terverifikasi (waspada, terkonfirmasi, selesai);
 * kasus 'masuk' atau 'sinyal' tidak pernah dibocorkan ke profil dapur.
 */
export async function getSppgProfil(rawId: string): Promise<SppgLookupResult> {
  const id = decodeURIComponent(rawId).trim();

  if (!UUID_REGEX.test(id)) {
    return { found: false, message: "Profil dapur SPPG tidak ditemukan." };
  }

  if (!hasSupabaseEnv()) {
    const match = buildFallbackSppgMap().get(id);
    if (!match) {
      return { found: false, message: "Profil dapur SPPG tidak ditemukan." };
    }
    return { found: true, data: match };
  }

  try {
    const admin = createAdminClient();
    const { data: sppg, error } = await admin
      .from("sppg")
      .select(
        "id, kode, nama, alamat, kecamatan, slhs_status, slhs_berlaku, skor_kepercayaan, is_simulasi",
      )
      .eq("id", id)
      .maybeSingle();

    if (error || !sppg) {
      return { found: false, message: "Profil dapur SPPG tidak ditemukan." };
    }

    const nowMs = Date.now();
    const batas90HariIso = new Date(nowMs - 90 * 24 * 3600_000).toISOString();
    const batas56HariIso = new Date(nowMs - 56 * 24 * 3600_000).toISOString();
    const batas30HariIso = new Date(nowMs - 30 * 24 * 3600_000).toISOString();

    const [
      { data: sekolahRows },
      { data: kasusRows },
      { data: laporan56Rows },
      { count: apresiasi30Count },
    ] = await Promise.all([
      admin
        .from("sekolah")
        .select("id, npsn, nama, jenjang, kecamatan, terverifikasi, is_simulasi")
        .eq("sppg_id", id)
        .order("nama", { ascending: true }),
      admin
        .from("kasus")
        .select(
          "id, level, jumlah_laporan, dibuka_at, ditutup_at, hasil_akhir, ringkasan_tindak_lanjut",
        )
        .eq("sppg_id", id)
        .in("level", ["waspada", "terkonfirmasi", "selesai"])
        .order("dibuka_at", { ascending: false }),
      admin
        .from("laporan")
        .select("tingkat, created_at")
        .eq("sppg_id", id)
        .eq("duplikat", false)
        .gte("created_at", batas56HariIso),
      admin
        .from("laporan")
        .select("id", { count: "exact", head: true })
        .eq("sppg_id", id)
        .eq("tingkat", "apresiasi")
        .eq("duplikat", false)
        .gte("created_at", batas30HariIso),
    ]);

    const kasusPublik = (kasusRows ?? []) as SppgKasusRiwayatItem[];
    const kasusIds = kasusPublik.map((k) => k.id);

    let tanggapanDapur: SppgTanggapanRiwayatItem[] = [];
    if (kasusIds.length > 0) {
      const { data: tanggapanRows } = await admin
        .from("tanggapan_sppg")
        .select("id, kasus_id, isi, lampiran, created_at")
        .in("kasus_id", kasusIds)
        .eq("disembunyikan", false)
        .order("created_at", { ascending: false });
      tanggapanDapur = (tanggapanRows ?? []) as SppgTanggapanRiwayatItem[];
    }

    const insiden90 = kasusPublik.filter(
      (k) =>
        k.dibuka_at >= batas90HariIso && k.hasil_akhir !== "tidak_terbukti",
    );

    // Hitung respons < 24 jam dari kasus terverifikasi yang memiliki hak jawab
    let responsCepat = kasusPublik.length === 0;
    if (kasusPublik.length > 0 && tanggapanDapur.length > 0) {
      const firstReplyByKasus = new Map<string, number>();
      for (const t of tanggapanDapur) {
        const ms = new Date(t.created_at).getTime();
        const prev = firstReplyByKasus.get(t.kasus_id);
        if (!prev || ms < prev) firstReplyByKasus.set(t.kasus_id, ms);
      }
      let sumJam = 0;
      let countReply = 0;
      for (const k of kasusPublik) {
        const rep = firstReplyByKasus.get(k.id);
        if (rep) {
          sumJam += Math.max(0, (rep - new Date(k.dibuka_at).getTime()) / 3600_000);
          countReply += 1;
        }
      }
      responsCepat = countReply > 0 && sumJam / countReply < 24;
    }

    const kasusAktif = kasusPublik.find(
      (k) =>
        (k.level === "terkonfirmasi" || k.level === "waspada") && !k.ditutup_at,
    );
    const skor = Number(sppg.skor_kepercayaan ?? 0);

    return {
      found: true,
      data: {
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: false,
        sppg: {
          id: String(sppg.id),
          kode: String(sppg.kode),
          nama: String(sppg.nama),
          alamat: String(sppg.alamat),
          kecamatan: String(sppg.kecamatan),
          slhs_status: sppg.slhs_status as SlhsStatus,
          slhs_berlaku: sppg.slhs_berlaku ? String(sppg.slhs_berlaku) : null,
          skor_kepercayaan: skor,
          label_kepercayaan: labelSkorKepercayaan(skor),
          level_saat_ini: kasusAktif?.level ?? "aman",
          badges: buildSppgBadges({
            slhsStatus: sppg.slhs_status as SlhsStatus,
            slhsBerlaku: sppg.slhs_berlaku ? String(sppg.slhs_berlaku) : null,
            tanpaInsiden90Hari: insiden90.length === 0,
            responsCepat,
            apresiasi30Hari: apresiasi30Count ?? 0,
          }),
          is_simulasi: Boolean(sppg.is_simulasi),
        },
        sekolah_dilayani: (sekolahRows ?? []) as SppgSekolahItem[],
        riwayat_kasus: kasusPublik,
        tanggapan_dapur: tanggapanDapur,
        tren_8_minggu: buildWeekBuckets(
          (laporan56Rows ?? []) as Array<{ tingkat: string; created_at: string }>,
        ),
      },
    };
  } catch {
    const fallback = buildFallbackSppgMap().get(id);
    if (fallback) {
      return { found: true, data: fallback };
    }
    return { found: false, message: "Gagal memuat profil dapur SPPG." };
  }
}
