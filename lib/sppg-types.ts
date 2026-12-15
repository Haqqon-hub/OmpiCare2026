import type { Level } from "@/components/ui";
import type { SlhsStatus } from "@/lib/supabase/types";

export interface SppgBadgeItem {
  kind: "slhs" | "insiden_90" | "respons" | "apresiasi";
  label: string;
  tone: "primary" | "warning" | "neutral";
}

export interface SppgSekolahItem {
  id: string;
  npsn: string;
  nama: string;
  jenjang: string;
  kecamatan: string;
  terverifikasi: boolean;
  is_simulasi: boolean;
}

export interface SppgKasusRiwayatItem {
  id: string;
  level: "waspada" | "terkonfirmasi" | "selesai";
  jumlah_laporan: number;
  dibuka_at: string;
  ditutup_at: string | null;
  hasil_akhir: string | null;
  ringkasan_tindak_lanjut: string | null;
}

export interface SppgTanggapanRiwayatItem {
  id: string;
  kasus_id: string;
  isi: string;
  lampiran: string[];
  created_at: string;
}

export interface SppgTrenMingguItem {
  minggu: string;
  keluhan: number;
  apresiasi: number;
}

export interface SppgProfilData {
  label_data: string;
  mode_simulasi_lokal: boolean;
  sppg: {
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
    badges: SppgBadgeItem[];
    is_simulasi: boolean;
  };
  sekolah_dilayani: SppgSekolahItem[];
  riwayat_kasus: SppgKasusRiwayatItem[];
  tanggapan_dapur: SppgTanggapanRiwayatItem[];
  tren_8_minggu: SppgTrenMingguItem[];
}

export type SppgLookupResult =
  | { found: true; data: SppgProfilData }
  | { found: false; message: string };
