import type {
  KategoriLaporan,
  LevelKasus,
  TingkatLaporan,
} from "@/lib/supabase/types";

export const KODE_LACAK_REGEX = /^CD-\d{4}-[A-Z0-9]{4}$/;

export interface TimelineLogItem {
  id: number | string;
  aktor_peran: string | null;
  aksi: string;
  dari: string | null;
  ke: string | null;
  alasan: string | null;
  created_at: string;
}

export interface TanggapanSppgPublic {
  id: string;
  isi: string;
  lampiran: string[];
  created_at: string;
}

export interface HasilLabRingkas {
  id: string;
  positif: boolean;
  ringkasan: string;
  is_simulasi: boolean;
  created_at: string;
}

export interface LacakKasusInfo {
  id: string;
  level: LevelKasus;
  jumlah_laporan: number;
  dibuka_at: string;
  ditutup_at: string | null;
  hasil_akhir: string | null;
  ringkasan_tindak_lanjut: string | null;
  kecamatan: string | null;
  sppg_id: string | null;
  sppg_nama: string | null;
  is_simulasi: boolean;
}

export interface LacakData {
  label_data: string;
  mode_simulasi_lokal: boolean;
  laporan: {
    kode_lacak: string;
    tingkat: TingkatLaporan;
    kategori: KategoriLaporan[];
    waktu_makan: string;
    dikirim_at: string;
    kecamatan: string | null;
  };
  kasus: LacakKasusInfo | null;
  tanggapan_sppg: TanggapanSppgPublic[];
  hasil_lab: HasilLabRingkas[];
  timeline: TimelineLogItem[];
}

export type LacakLookupResult =
  | { found: true; data: LacakData }
  | { found: false; kode: string; message: string };
