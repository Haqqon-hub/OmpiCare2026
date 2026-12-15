import "server-only";
import type {
  BerandaData,
  KasusPublikItem,
  PetaMarkerItem,
  SekolahSearchItem,
  SppgDirectoryItem,
} from "@/lib/beranda-types";
import { labelSkorKepercayaan } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import type { KategoriLaporan, SlhsStatus } from "@/lib/supabase/types";
import { buildSimulasiFallbackBeranda } from "./beranda-fallback";

const KECAMATAN_CENTROID_FALLBACK: Record<string, { lat: number; lng: number }> = {
  Tembalang: { lat: -7.0545, lng: 110.4385 },
  Banyumanik: { lat: -7.0665, lng: 110.4195 },
  Pedurungan: { lat: -7.0075, lng: 110.4615 },
  Candisari: { lat: -7.0215, lng: 110.4255 },
  "Semarang Tengah": { lat: -6.9845, lng: 110.4155 },
  Ngaliyan: { lat: -7.0015, lng: 110.3495 },
};

function hasSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

/**
 * Mengambil seluruh data publik Beranda di server.
 * Tidak pernah menyertakan pelapor_id, phone_hash, device_hash, atau ip_hash.
 */
export async function getBerandaData(): Promise<BerandaData> {
  if (!hasSupabaseEnv()) {
    return buildSimulasiFallbackBeranda();
  }

  try {
    const admin = createAdminClient();
    const now = new Date();
    const awalBulanIso = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
    ).toISOString();
    const batas7HariIso = new Date(now.getTime() - 6 * 24 * 3600_000).toISOString();
    const batas90HariMs = now.getTime() - 90 * 24 * 3600_000;

    const [
      { data: sppgRows, error: sppgErr },
      { data: sekolahRows, error: sekErr },
      { data: semuaKasus, error: kasErr },
      { data: kasusPublikRows, error: pubErr },
      { data: lapBulanRows },
      { data: apresiasiRows },
      { data: laporanKasusRows },
      { data: buktiDisetujuiRows },
      { data: logResponsRows },
    ] = await Promise.all([
      admin
        .from("sppg")
        .select(
          "id, kode, nama, alamat, kecamatan, lat, lng, slhs_status, slhs_berlaku, skor_kepercayaan, is_simulasi"
        )
        .order("skor_kepercayaan", { ascending: false }),
      admin
        .from("sekolah")
        .select(
          "id, npsn, nama, jenjang, alamat, kecamatan, lat, lng, sppg_id, sppg:sppg_id (id, kode, nama, slhs_status, skor_kepercayaan)"
        )
        .order("nama", { ascending: true }),
      admin
        .from("kasus")
        .select("id, sppg_id, level, jumlah_laporan, dibuka_at, ditutup_at, hasil_akhir"),
      admin
        .from("v_kasus_publik")
        .select("*")
        .order("dibuka_at", { ascending: false }),
      admin
        .from("laporan")
        .select("id, sppg_id, tingkat, duplikat, created_at")
        .gte("created_at", awalBulanIso),
      admin
        .from("laporan")
        .select(
          "id, catatan, kategori, created_at, sekolah:sekolah_id (kecamatan), sppg:sppg_id (nama)"
        )
        .eq("tingkat", "apresiasi")
        .eq("duplikat", false)
        .not("catatan", "is", null)
        .order("created_at", { ascending: false })
        .limit(6),
      admin
        .from("laporan")
        .select("id, kasus_id, kategori")
        .not("kasus_id", "is", null)
        .eq("duplikat", false),
      admin
        .from("laporan_bukti")
        .select("laporan_id, path_public")
        .eq("moderasi", "disetujui")
        .eq("jenis", "foto")
        .not("path_public", "is", null),
      admin
        .from("status_log")
        .select("kasus_id, aksi, created_at")
        .in("aksi", ["tolak", "tolak_palsu", "naik_level"]),
    ]);

    if (sppgErr || sekErr || kasErr || pubErr) {
      return buildSimulasiFallbackBeranda();
    }

    const sppgList = sppgRows ?? [];
    const sekolahList = sekolahRows ?? [];
    const kasusList = semuaKasus ?? [];
    const lapBulanList = lapBulanRows ?? [];

    // 1. Tren 7 hari terakhir untuk sparkline kartu "Laporan bulan ini"
    const hariBuckets = new Map<string, number>();
    const hariLabels: Array<{ key: string; label: string }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 3600_000);
      const key = d.toISOString().slice(0, 10);
      const label =
        i === 0
          ? "Hari ini"
          : new Intl.DateTimeFormat("id-ID", { weekday: "short" }).format(d);
      hariLabels.push({ key, label });
      hariBuckets.set(key, 0);
    }
    for (const l of lapBulanList) {
      if (l.created_at >= batas7HariIso) {
        const key = String(l.created_at).slice(0, 10);
        if (hariBuckets.has(key)) {
          hariBuckets.set(key, (hariBuckets.get(key) ?? 0) + 1);
        }
      }
    }
    const tren_harian = hariLabels.map((h) => ({
      label: h.label,
      jumlah: hariBuckets.get(h.key) ?? 0,
    }));

    // 2. Statistik bento
    const totalSppg = sppgList.length;
    const sppgSlhsAktif = sppgList.filter((s) => s.slhs_status === "aktif").length;

    const kasusValid = kasusList.filter((k) => k.level !== "ditolak");
    const kasusDitindaklanjuti = kasusValid.filter((k) =>
      ["waspada", "terkonfirmasi", "selesai"].includes(k.level)
    ).length;
    const persentase_ditindaklanjuti =
      kasusValid.length > 0
        ? Math.round((kasusDitindaklanjuti / kasusValid.length) * 100)
        : 100;

    const firstResponseByKasus = new Map<string, number>();
    for (const log of logResponsRows ?? []) {
      if (!log.kasus_id) continue;
      const tMs = new Date(log.created_at).getTime();
      const prev = firstResponseByKasus.get(log.kasus_id);
      if (!prev || tMs < prev) {
        firstResponseByKasus.set(log.kasus_id, tMs);
      }
    }

    let sumJam = 0;
    let countResp = 0;
    const sppgResponsCepat = new Set<string>();
    for (const k of kasusList) {
      const respMs =
        firstResponseByKasus.get(k.id) ??
        (k.ditutup_at ? new Date(k.ditutup_at).getTime() : null);
      if (respMs) {
        const diffJam = Math.max(0.5, (respMs - new Date(k.dibuka_at).getTime()) / 3600_000);
        sumJam += diffJam;
        countResp += 1;
        if (diffJam < 24) {
          sppgResponsCepat.add(k.sppg_id);
        }
      }
    }
    const rata_jam_respons =
      countResp > 0 ? Math.round((sumJam / countResp) * 10) / 10 : 4;

    const activeVerifiedSppg = new Map<string, "waspada" | "terkonfirmasi">();
    const sppgInsiden90Hari = new Set<string>();
    for (const k of kasusList) {
      if (
        (k.level === "waspada" || k.level === "terkonfirmasi") &&
        !k.ditutup_at
      ) {
        const prev = activeVerifiedSppg.get(k.sppg_id);
        if (!prev || k.level === "terkonfirmasi") {
          activeVerifiedSppg.set(k.sppg_id, k.level);
        }
      }
      if (
        (k.level === "waspada" || k.level === "terkonfirmasi" || k.hasil_akhir === "terbukti") &&
        new Date(k.dibuka_at).getTime() >= batas90HariMs
      ) {
        sppgInsiden90Hari.add(k.sppg_id);
      }
    }

    const status_hari_ini = {
      aman: Math.max(0, totalSppg - activeVerifiedSppg.size),
      sinyal: kasusList.filter((k) => k.level === "sinyal" && !k.ditutup_at).length,
      waspada: kasusList.filter((k) => k.level === "waspada" && !k.ditutup_at).length,
      terkonfirmasi: kasusList.filter(
        (k) => k.level === "terkonfirmasi" && !k.ditutup_at
      ).length,
      selesai: kasusList.filter((k) => k.level === "selesai").length,
    };

    const apresiasi_terbaru = (apresiasiRows ?? []).map((a) => ({
      id: String(a.id),
      kutipan: String(a.catatan ?? ""),
      kategori: (a.kategori as KategoriLaporan[]) ?? ["menu_enak"],
      kecamatan:
        (a.sekolah as unknown as { kecamatan?: string } | null)?.kecamatan ?? null,
      sppg_nama: (a.sppg as unknown as { nama?: string } | null)?.nama ?? null,
      waktu: String(a.created_at),
    }));

    // 3. Peta markers (mengikuti visibilitas /api/peta)
    const sekolahCountBySppg = new Map<string, number>();
    const sekolahCoordsByKec = new Map<string, Array<{ lat: number; lng: number }>>();
    for (const s of sekolahList) {
      if (s.sppg_id) {
        sekolahCountBySppg.set(s.sppg_id, (sekolahCountBySppg.get(s.sppg_id) ?? 0) + 1);
      }
      const arr = sekolahCoordsByKec.get(s.kecamatan) ?? [];
      arr.push({ lat: s.lat, lng: s.lng });
      sekolahCoordsByKec.set(s.kecamatan, arr);
    }

    const sppgById = new Map(sppgList.map((d) => [d.id, d]));
    const verifiedCaseBySppg = new Map<
      string,
      { id: string; level: "waspada" | "terkonfirmasi"; jumlah_laporan: number }
    >();
    const sinyalMarkers: PetaMarkerItem[] = [];

    for (const k of kasusList.filter(
      (item) =>
        ["sinyal", "waspada", "terkonfirmasi"].includes(item.level) && !item.ditutup_at
    )) {
      if (k.level === "sinyal") {
        const dapur = sppgById.get(k.sppg_id);
        const kec = dapur?.kecamatan ?? "Tidak diketahui";
        const kecCoords = sekolahCoordsByKec.get(kec);
        let centroid = KECAMATAN_CENTROID_FALLBACK[kec];
        if (!centroid && kecCoords && kecCoords.length > 0) {
          const sumLat = kecCoords.reduce((acc, c) => acc + c.lat, 0);
          const sumLng = kecCoords.reduce((acc, c) => acc + c.lng, 0);
          centroid = {
            lat: Number((sumLat / kecCoords.length).toFixed(5)),
            lng: Number((sumLng / kecCoords.length).toFixed(5)),
          };
        }
        if (!centroid) centroid = { lat: -7.02, lng: 110.42 };

        sinyalMarkers.push({
          marker_id: `sinyal-${k.id}`,
          jenis_marker: "area_kecamatan",
          bentuk_penanda: "belah_ketupat",
          level: "sinyal",
          label_status: "Sedang dicek",
          kasus_id: k.id,
          kecamatan: kec,
          sppg_id: null,
          sppg_nama: null,
          jumlah_laporan_kasus: k.jumlah_laporan,
          lat: centroid.lat,
          lng: centroid.lng,
          is_simulasi: true,
        });
      } else if (k.level === "waspada" || k.level === "terkonfirmasi") {
        const prev = verifiedCaseBySppg.get(k.sppg_id);
        if (!prev || (k.level === "terkonfirmasi" && prev.level !== "terkonfirmasi")) {
          verifiedCaseBySppg.set(k.sppg_id, {
            id: k.id,
            level: k.level,
            jumlah_laporan: k.jumlah_laporan,
          });
        }
      }
    }

    const dapurMarkers: PetaMarkerItem[] = sppgList.map((d) => {
      const vKasus = verifiedCaseBySppg.get(d.id);
      const level = vKasus ? vKasus.level : "aman";
      return {
        marker_id: `sppg-${d.id}`,
        jenis_marker: "dapur_sppg",
        bentuk_penanda:
          level === "terkonfirmasi"
            ? "segi_delapan"
            : level === "waspada"
              ? "segitiga"
              : "lingkaran",
        level,
        label_status:
          level === "terkonfirmasi"
            ? "Terkonfirmasi lab"
            : level === "waspada"
              ? "Waspada"
              : "Aman",
        kasus_id: vKasus?.id ?? null,
        kecamatan: d.kecamatan,
        sppg_id: d.id,
        sppg_nama: d.nama,
        slhs_status: d.slhs_status as SlhsStatus,
        skor_kepercayaan: d.skor_kepercayaan,
        jumlah_sekolah: sekolahCountBySppg.get(d.id) ?? 0,
        jumlah_laporan_kasus: vKasus?.jumlah_laporan ?? 0,
        lat: d.lat,
        lng: d.lng,
        is_simulasi: d.is_simulasi,
      };
    });

    // 4. Kasus publik + kategori + foto termoderasi (jika ada)
    const kategoriByKasus = new Map<string, Set<KategoriLaporan>>();
    const firstPhotoByLaporan = new Map<string, string>();
    for (const b of buktiDisetujuiRows ?? []) {
      if (b.laporan_id && b.path_public && !firstPhotoByLaporan.has(b.laporan_id)) {
        const url = admin.storage
          .from("bukti-public")
          .getPublicUrl(String(b.path_public)).data.publicUrl;
        firstPhotoByLaporan.set(b.laporan_id, url);
      }
    }
    const fotoByKasus = new Map<string, string>();
    for (const l of laporanKasusRows ?? []) {
      if (!l.kasus_id) continue;
      const set = kategoriByKasus.get(l.kasus_id) ?? new Set<KategoriLaporan>();
      for (const k of (l.kategori as KategoriLaporan[]) ?? []) set.add(k);
      kategoriByKasus.set(l.kasus_id, set);

      if (!fotoByKasus.has(l.kasus_id) && firstPhotoByLaporan.has(l.id)) {
        fotoByKasus.set(l.kasus_id, firstPhotoByLaporan.get(l.id)!);
      }
    }

    const kasus: KasusPublikItem[] = (kasusPublikRows ?? []).map((row) => ({
      id: String(row.id),
      level: row.level as KasusPublikItem["level"],
      jumlah_laporan: Number(row.jumlah_laporan ?? 0),
      pelapor_independen: Number(row.pelapor_independen ?? 0),
      dibuka_at: String(row.dibuka_at),
      terakhir_laporan_at: String(row.terakhir_laporan_at),
      ditutup_at: row.ditutup_at ? String(row.ditutup_at) : null,
      hasil_akhir: (row.hasil_akhir as KasusPublikItem["hasil_akhir"]) ?? null,
      ringkasan_tindak_lanjut: row.ringkasan_tindak_lanjut
        ? String(row.ringkasan_tindak_lanjut)
        : null,
      kecamatan: String(row.kecamatan ?? ""),
      is_simulasi: Boolean(row.is_simulasi),
      sppg_id: row.sppg_id ? String(row.sppg_id) : null,
      sppg_kode: row.sppg_kode ? String(row.sppg_kode) : null,
      sppg_nama: row.sppg_nama ? String(row.sppg_nama) : null,
      jumlah_tanggapan: Number(row.jumlah_tanggapan ?? 0),
      jumlah_sekolah_terdampak: Number(row.jumlah_sekolah_terdampak ?? 0),
      kategori: Array.from(kategoriByKasus.get(String(row.id)) ?? []),
      foto_url: fotoByKasus.get(String(row.id)) ?? null,
    }));

    // 5. Direktori SPPG
    const apresiasiBulanBySppg = new Map<string, number>();
    for (const l of lapBulanList) {
      if (l.tingkat === "apresiasi" && !l.duplikat && l.sppg_id) {
        apresiasiBulanBySppg.set(
          l.sppg_id,
          (apresiasiBulanBySppg.get(l.sppg_id) ?? 0) + 1
        );
      }
    }

    const sppg_direktori: SppgDirectoryItem[] = sppgList.map((d) => ({
      id: d.id,
      kode: d.kode,
      nama: d.nama,
      alamat: d.alamat,
      kecamatan: d.kecamatan,
      slhs_status: d.slhs_status as SlhsStatus,
      slhs_berlaku: d.slhs_berlaku,
      skor_kepercayaan: d.skor_kepercayaan,
      label_kepercayaan: labelSkorKepercayaan(d.skor_kepercayaan),
      level_saat_ini: activeVerifiedSppg.get(d.id) ?? "aman",
      jumlah_sekolah: sekolahCountBySppg.get(d.id) ?? 0,
      apresiasi_bulan_ini: apresiasiBulanBySppg.get(d.id) ?? 0,
      respons_cepat: sppgResponsCepat.has(d.id),
      tanpa_insiden_90_hari: !sppgInsiden90Hari.has(d.id),
      is_simulasi: d.is_simulasi,
    }));

    // 6. Sekolah awal untuk pencarian instan di Hero
    const sekolah_awal: SekolahSearchItem[] = sekolahList.slice(0, 20).map((s) => {
      const sppgObj = s.sppg as unknown as {
        id: string;
        kode: string;
        nama: string;
        slhs_status: SlhsStatus;
        skor_kepercayaan: number;
      } | null;
      return {
        id: s.id,
        npsn: s.npsn,
        nama: s.nama,
        jenjang: s.jenjang,
        alamat: s.alamat,
        kecamatan: s.kecamatan,
        sppg_id: s.sppg_id,
        sppg_ringkas: sppgObj
          ? {
              ...sppgObj,
              level_saat_ini: activeVerifiedSppg.get(sppgObj.id) ?? "aman",
            }
          : null,
      };
    });

    return {
      label_sumber: "Data simulasi OmpiCare",
      mode_simulasi_lokal: false,
      bento: {
        laporan_bulan_ini: lapBulanList.length,
        tren_harian,
        persentase_ditindaklanjuti,
        rata_jam_respons,
        dapur_slhs_aktif: sppgSlhsAktif,
        total_dapur: totalSppg,
        status_hari_ini,
        apresiasi_terbaru,
      },
      markers: [...dapurMarkers, ...sinyalMarkers],
      kasus,
      sppg_direktori,
      sekolah_awal,
    };
  } catch {
    return buildSimulasiFallbackBeranda();
  }
}
