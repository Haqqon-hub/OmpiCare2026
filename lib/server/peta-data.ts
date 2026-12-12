import "server-only";
import type { PetaMarkerItem } from "@/lib/beranda-types";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SlhsStatus } from "@/lib/supabase/types";
import { buildSimulasiFallbackBeranda } from "./beranda-fallback";

const KECAMATAN_CENTROID_FALLBACK: Record<string, { lat: number; lng: number }> = {
  Tembalang: { lat: -7.0545, lng: 110.4385 },
  Banyumanik: { lat: -7.0665, lng: 110.4195 },
  Pedurungan: { lat: -7.0075, lng: 110.4615 },
  Candisari: { lat: -7.0215, lng: 110.4255 },
  "Semarang Tengah": { lat: -6.9845, lng: 110.4155 },
  Ngaliyan: { lat: -7.0015, lng: 110.3495 },
};

export interface PetaPageData {
  label_data: string;
  mode_simulasi_lokal: boolean;
  ringkasan: {
    semua: number;
    aman: number;
    sinyal: number;
    waspada: number;
    terkonfirmasi: number;
  };
  kecamatan_list: string[];
  markers: PetaMarkerItem[];
}

function hasSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

function buildPetaPageData(
  markers: PetaMarkerItem[],
  modeSimulasiLokal: boolean,
): PetaPageData {
  const aman = markers.filter((m) => m.level === "aman").length;
  const sinyal = markers.filter((m) => m.level === "sinyal").length;
  const waspada = markers.filter((m) => m.level === "waspada").length;
  const terkonfirmasi = markers.filter((m) => m.level === "terkonfirmasi").length;

  const kecamatanSet = new Set<string>();
  for (const m of markers) {
    if (m.kecamatan && m.kecamatan !== "Tidak diketahui") {
      kecamatanSet.add(m.kecamatan);
    }
  }

  return {
    label_data: "Data simulasi OmpiCare",
    mode_simulasi_lokal: modeSimulasiLokal,
    ringkasan: {
      semua: markers.length,
      aman,
      sinyal,
      waspada,
      terkonfirmasi,
    },
    kecamatan_list: Array.from(kecamatanSet).sort((a, b) => a.localeCompare(b, "id")),
    markers,
  };
}

/**
 * Mengambil data marker peta pemantauan di server.
 * Level 'sinyal' memakai titik tengah kecamatan TANPA sppg_id & TANPA sppg_nama.
 */
export async function getPetaData(): Promise<PetaPageData> {
  if (!hasSupabaseEnv()) {
    return buildPetaPageData(buildSimulasiFallbackBeranda().markers, true);
  }

  try {
    const admin = createAdminClient();
    const [
      { data: sppgList, error: sppgErr },
      { data: sekolahList, error: sekErr },
      { data: kasusAktif, error: kasErr },
    ] = await Promise.all([
      admin
        .from("sppg")
        .select(
          "id, kode, nama, kecamatan, lat, lng, slhs_status, skor_kepercayaan, is_simulasi",
        )
        .order("nama", { ascending: true }),
      admin.from("sekolah").select("id, kecamatan, lat, lng, sppg_id"),
      admin
        .from("kasus")
        .select("id, sppg_id, level, jumlah_laporan, dibuka_at")
        .in("level", ["sinyal", "waspada", "terkonfirmasi"])
        .is("ditutup_at", null)
        .order("dibuka_at", { ascending: false }),
    ]);

    if (sppgErr || sekErr || kasErr) {
      return buildPetaPageData(buildSimulasiFallbackBeranda().markers, true);
    }

    const sekolahCountBySppg = new Map<string, number>();
    const sekolahCoordsByKec = new Map<string, Array<{ lat: number; lng: number }>>();

    for (const s of sekolahList ?? []) {
      if (s.sppg_id) {
        sekolahCountBySppg.set(
          s.sppg_id,
          (sekolahCountBySppg.get(s.sppg_id) ?? 0) + 1,
        );
      }
      const arr = sekolahCoordsByKec.get(s.kecamatan) ?? [];
      arr.push({ lat: s.lat, lng: s.lng });
      sekolahCoordsByKec.set(s.kecamatan, arr);
    }

    const sppgById = new Map((sppgList ?? []).map((d) => [d.id, d]));
    const verifiedCaseBySppg = new Map<
      string,
      { id: string; level: "waspada" | "terkonfirmasi"; jumlah_laporan: number }
    >();
    const sinyalMarkers: PetaMarkerItem[] = [];

    for (const k of kasusAktif ?? []) {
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
        if (!centroid) {
          centroid = { lat: -7.02, lng: 110.42 };
        }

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

    const dapurMarkers: PetaMarkerItem[] = (sppgList ?? []).map((d) => {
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

    return buildPetaPageData([...dapurMarkers, ...sinyalMarkers], false);
  } catch {
    return buildPetaPageData(buildSimulasiFallbackBeranda().markers, true);
  }
}
