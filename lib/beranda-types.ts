import type { Level } from "@/components/ui";
import type { KategoriLaporan, SlhsStatus } from "@/lib/supabase/types";

export interface BentoStatsData {
  laporan_bulan_ini: number;
  tren_harian: Array<{ label: string; jumlah: number }>;
  persentase_ditindaklanjuti: number;
  rata_jam_respons: number;
  dapur_slhs_aktif: number;
  total_dapur: number;
  status_hari_ini: {
    aman: number;
    sinyal: number;
    waspada: number;
    terkonfirmasi: number;
    selesai: number;
  };
  apresiasi_terbaru: ApresiasiItem[];
}

export interface ApresiasiItem {
  id: string;
  kutipan: string;
  kategori: KategoriLaporan[];
  kecamatan: string | null;
  sppg_nama: string | null;
  waktu: string;
}

export interface PetaMarkerItem {
  marker_id: string;
  jenis_marker: "area_kecamatan" | "dapur_sppg";
  bentuk_penanda: "lingkaran" | "belah_ketupat" | "segitiga" | "segi_delapan";
  level: Exclude<Level, "selesai">;
  label_status: string;
  kasus_id: string | null;
  kecamatan: string;
  sppg_id: string | null;
  sppg_nama: string | null;
  slhs_status?: SlhsStatus;
  skor_kepercayaan?: number;
  jumlah_sekolah?: number;
  jumlah_laporan_kasus?: number;
  lat: number;
  lng: number;
  is_simulasi: boolean;
}

export interface KasusPublikItem {
  id: string;
  level: Exclude<Level, "aman">;
  jumlah_laporan: number;
  pelapor_independen: number;
  dibuka_at: string;
  terakhir_laporan_at: string;
  ditutup_at: string | null;
  hasil_akhir: "terbukti" | "tidak_terbukti" | "perbaikan_selesai" | null;
  ringkasan_tindak_lanjut: string | null;
  kecamatan: string;
  is_simulasi: boolean;
  /** Hanya terisi untuk level >= waspada (waspada, terkonfirmasi, selesai). */
  sppg_id: string | null;
  sppg_kode: string | null;
  sppg_nama: string | null;
  jumlah_tanggapan: number;
  jumlah_sekolah_terdampak: number;
  kategori: KategoriLaporan[];
  foto_url: string | null;
}

export interface SekolahSearchItem {
  id: string;
  npsn: string;
  nama: string;
  jenjang: string;
  alamat: string;
  kecamatan: string;
  sppg_id: string | null;
  sppg_ringkas: {
    id: string;
    kode: string;
    nama: string;
    slhs_status: SlhsStatus;
    skor_kepercayaan: number;
    level_saat_ini?: Level;
  } | null;
}

export interface SppgDirectoryItem {
  id: string;
  kode: string;
  nama: string;
  alamat: string;
  kecamatan: string;
  slhs_status: SlhsStatus;
  slhs_berlaku: string | null;
  skor_kepercayaan: number;
  label_kepercayaan: "Baik" | "Cukup" | "Perlu perhatian";
  level_saat_ini: Level;
  jumlah_sekolah: number;
  apresiasi_bulan_ini: number;
  respons_cepat: boolean;
  tanpa_insiden_90_hari: boolean;
  is_simulasi: boolean;
}

export interface BerandaData {
  label_sumber: string;
  mode_simulasi_lokal: boolean;
  bento: BentoStatsData;
  markers: PetaMarkerItem[];
  kasus: KasusPublikItem[];
  sppg_direktori: SppgDirectoryItem[];
  sekolah_awal: SekolahSearchItem[];
}
