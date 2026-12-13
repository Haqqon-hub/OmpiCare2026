import "server-only";
import type {
  PeringatanItem,
  SekolahDashboardData,
  SekolahDashboardResult,
  SekolahKasusItem,
  UndanganItem,
} from "@/lib/sekolah-types";
import { getAuthenticatedActor } from "@/lib/server/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import type { LevelKasus, Peran } from "@/lib/supabase/types";

const PESAN_PERINGATAN_STANDAR =
  "Ada laporan gejala dari sekolah lain yang dilayani dapur yang sama. Periksa kondisi makanan (bau, warna, suhu) sebelum dibagikan.";

function hasSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

function buildFallbackSekolahData(): SekolahDashboardData {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();
  const daysOffset = (d: number) =>
    new Date(now + d * 24 * 3600_000).toISOString();

  const sekolahId = "22222222-2222-4222-8222-222222222201";
  const sppgId = "11111111-1111-4111-8111-111111111101";

  return {
    label_data: "Data simulasi OmpiCare",
    mode_simulasi_lokal: true,
    pesan_peringatan_standar: PESAN_PERINGATAN_STANDAR,
    actor: {
      peran: "sekolah",
      nama_tampil: "Operator SDN 01 Tembalang (Simulasi)",
      sekolah: {
        id: sekolahId,
        npsn: "99000101",
        nama: "SDN 01 Tembalang (Simulasi)",
        jenjang: "SD",
        kecamatan: "Tembalang",
        sppg_id: sppgId,
      },
    },
    peringatan: [
      {
        id: "88888888-8888-4888-8888-888888888801",
        kasus_id: "33333333-3333-4333-8333-333333333301",
        sekolah_id: sekolahId,
        dikirim_at: hoursAgo(2),
        diperiksa_at: null,
        kasus_level: "waspada",
        kasus_jumlah_laporan: 2,
      },
      {
        id: "88888888-8888-4888-8888-888888888802",
        kasus_id: "33333333-3333-4333-8333-333333333301",
        sekolah_id: sekolahId,
        dikirim_at: hoursAgo(6),
        diperiksa_at: hoursAgo(5.5),
        kasus_level: "waspada",
        kasus_jumlah_laporan: 2,
      },
    ],
    kasus: [
      {
        id: "33333333-3333-4333-8333-333333333303",
        level: "sinyal",
        jumlah_laporan: 2,
        pelapor_independen: 2,
        menunggu_admin: false,
        dibuka_at: hoursAgo(3),
        ditutup_at: null,
        hasil_akhir: null,
        ringkasan_tindak_lanjut:
          "Terdeteksi 2 laporan independen pada klaster 24 jam. Mohon Bapak/Ibu konfirmasi bila ada temuan di sekolah.",
        sudah_dikonfirmasi_user: false,
        jumlah_konfirmasi: 0,
      },
      {
        id: "33333333-3333-4333-8333-333333333301",
        level: "waspada",
        jumlah_laporan: 2,
        pelapor_independen: 2,
        menunggu_admin: false,
        dibuka_at: hoursAgo(8),
        ditutup_at: null,
        hasil_akhir: null,
        ringkasan_tindak_lanjut:
          "Sampel makanan telah diambil sanitarian untuk pemeriksaan laboratorium.",
        sudah_dikonfirmasi_user: true,
        jumlah_konfirmasi: 1,
      },
    ],
    undangan: [
      {
        kode: "GURU-SIM001",
        sekolah_id: sekolahId,
        peran: "guru",
        kelas: null,
        maks_pakai: 1,
        dipakai: 0,
        berlaku_sampai: daysOffset(7),
        dicabut: false,
        created_at: hoursAgo(24),
      },
      {
        kode: "SISWA-5ASIM",
        sekolah_id: sekolahId,
        peran: "siswa",
        kelas: "5A",
        maks_pakai: 40,
        dipakai: 3,
        berlaku_sampai: daysOffset(7),
        dicabut: false,
        created_at: hoursAgo(24),
      },
      {
        kode: "GURU-EXP999",
        sekolah_id: sekolahId,
        peran: "guru",
        kelas: null,
        maks_pakai: 1,
        dipakai: 0,
        berlaku_sampai: daysOffset(-2),
        dicabut: false,
        created_at: hoursAgo(216),
      },
      {
        kode: "SISWA-REV888",
        sekolah_id: sekolahId,
        peran: "siswa",
        kelas: "6B",
        maks_pakai: 40,
        dipakai: 1,
        berlaku_sampai: daysOffset(5),
        dicabut: true,
        created_at: hoursAgo(48),
      },
    ],
  };
}

/**
 * Mengambil data Dashboard Sekolah / Guru di server.
 * Tidak pernah mengembalikan userId, pelapor_id, phone_hash, device_hash, atau ip_hash.
 */
export async function getSekolahDashboardData(): Promise<SekolahDashboardResult> {
  if (!hasSupabaseEnv()) {
    return { status: "ok", data: buildFallbackSekolahData() };
  }

  const actor = await getAuthenticatedActor();
  if (!actor) {
    return { status: "unauthenticated" };
  }

  const allowed: Peran[] = ["sekolah", "guru", "puskesmas", "admin"];
  if (!allowed.includes(actor.profile.peran)) {
    return { status: "forbidden", peran: actor.profile.peran };
  }

  const admin = createAdminClient();
  const sekolahId = actor.profile.sekolah_id;

  let sekolahInfo: SekolahDashboardData["actor"]["sekolah"] = null;
  if (sekolahId) {
    const { data: sekRow } = await admin
      .from("sekolah")
      .select("id, npsn, nama, jenjang, kecamatan, sppg_id")
      .eq("id", sekolahId)
      .maybeSingle();

    if (sekRow) {
      sekolahInfo = {
        id: String(sekRow.id),
        npsn: String(sekRow.npsn),
        nama: String(sekRow.nama),
        jenjang: String(sekRow.jenjang),
        kecamatan: String(sekRow.kecamatan),
        sppg_id: sekRow.sppg_id ? String(sekRow.sppg_id) : null,
      };
    }
  }

  // 1. Peringatan antar-sekolah (scoped ke sekolah akun, atau semua untuk admin)
  let peringatanQuery = admin
    .from("peringatan")
    .select(
      "id, kasus_id, sekolah_id, dikirim_at, diperiksa_at, kasus:kasus_id (level, jumlah_laporan)",
    )
    .order("dikirim_at", { ascending: false });

  if (actor.profile.peran !== "admin") {
    peringatanQuery = sekolahId
      ? peringatanQuery.eq("sekolah_id", sekolahId)
      : peringatanQuery.eq("sekolah_id", "00000000-0000-0000-0000-000000000000");
  }

  // 2. Kasus terkait SPPG sekolah
  const sppgId = actor.profile.sppg_id ?? sekolahInfo?.sppg_id ?? null;
  const kasusPromise = sppgId
    ? admin
        .from("kasus")
        .select(
          "id, level, jumlah_laporan, pelapor_independen, menunggu_admin, dibuka_at, ditutup_at, hasil_akhir, ringkasan_tindak_lanjut",
        )
        .eq("sppg_id", sppgId)
        .neq("level", "ditolak")
        .order("dibuka_at", { ascending: false })
    : actor.profile.peran === "admin" || actor.profile.peran === "puskesmas"
      ? admin
          .from("kasus")
          .select(
            "id, level, jumlah_laporan, pelapor_independen, menunggu_admin, dibuka_at, ditutup_at, hasil_akhir, ringkasan_tindak_lanjut",
          )
          .neq("level", "ditolak")
          .order("dibuka_at", { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [] as Array<Record<string, unknown>> });

  // 3. Undangan (khusus sekolah & admin)
  const undanganPromise =
    actor.profile.peran === "sekolah" || actor.profile.peran === "admin"
      ? (() => {
          let q = admin
            .from("undangan")
            .select(
              "kode, sekolah_id, peran, kelas, maks_pakai, dipakai, berlaku_sampai, dicabut, created_at",
            )
            .order("created_at", { ascending: false });
          if (actor.profile.peran === "sekolah" && sekolahId) {
            q = q.eq("sekolah_id", sekolahId);
          }
          return q;
        })()
      : Promise.resolve({ data: [] as Array<Record<string, unknown>> });

  const [{ data: peringatanRows }, { data: kasusRows }, { data: undanganRows }] =
    await Promise.all([peringatanQuery, kasusPromise, undanganPromise]);

  const kasusListRaw = (kasusRows ?? []) as Array<{
    id: string;
    level: LevelKasus;
    jumlah_laporan: number;
    pelapor_independen: number;
    menunggu_admin: boolean;
    dibuka_at: string;
    ditutup_at: string | null;
    hasil_akhir: string | null;
    ringkasan_tindak_lanjut: string | null;
  }>;

  const kasusIds = kasusListRaw.map((k) => k.id);
  const confirmedByUser = new Set<string>();
  const konfirmasiCount = new Map<string, number>();

  if (kasusIds.length > 0) {
    const { data: konfRows } = await admin
      .from("konfirmasi")
      .select("kasus_id, oleh")
      .in("kasus_id", kasusIds);

    for (const row of konfRows ?? []) {
      const kId = String(row.kasus_id);
      konfirmasiCount.set(kId, (konfirmasiCount.get(kId) ?? 0) + 1);
      if (row.oleh === actor.userId) {
        confirmedByUser.add(kId);
      }
    }
  }

  const peringatan: PeringatanItem[] = (peringatanRows ?? []).map((row) => {
    const kObj = row.kasus as unknown as {
      level?: LevelKasus;
      jumlah_laporan?: number;
    } | null;
    return {
      id: String(row.id),
      kasus_id: String(row.kasus_id),
      sekolah_id: String(row.sekolah_id),
      dikirim_at: String(row.dikirim_at),
      diperiksa_at: row.diperiksa_at ? String(row.diperiksa_at) : null,
      kasus_level: kObj?.level ?? null,
      kasus_jumlah_laporan: Number(kObj?.jumlah_laporan ?? 0),
    };
  });

  const kasus: SekolahKasusItem[] = kasusListRaw.map((k) => ({
    ...k,
    sudah_dikonfirmasi_user: confirmedByUser.has(k.id),
    jumlah_konfirmasi: konfirmasiCount.get(k.id) ?? 0,
  }));

  const undangan: UndanganItem[] = (undanganRows ?? []) as UndanganItem[];

  return {
    status: "ok",
    data: {
      label_data: "Data simulasi OmpiCare",
      mode_simulasi_lokal: false,
      pesan_peringatan_standar: PESAN_PERINGATAN_STANDAR,
      actor: {
        peran: actor.profile.peran,
        nama_tampil:
          actor.profile.nama_tampil ??
          actor.email ??
          (actor.profile.peran === "guru" ? "Guru Sekolah" : "Operator Sekolah"),
        sekolah: sekolahInfo,
      },
      peringatan,
      kasus,
      undangan,
    },
  };
}
