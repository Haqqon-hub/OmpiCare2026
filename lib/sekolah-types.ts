import type { LevelKasus, Peran } from "@/lib/supabase/types";

export interface SekolahActorInfo {
  peran: Peran;
  nama_tampil: string;
  sekolah: {
    id: string;
    npsn: string;
    nama: string;
    jenjang: string;
    kecamatan: string;
    sppg_id: string | null;
  } | null;
}

export interface PeringatanItem {
  id: string;
  kasus_id: string;
  sekolah_id: string;
  dikirim_at: string;
  diperiksa_at: string | null;
  kasus_level: LevelKasus | null;
  kasus_jumlah_laporan: number;
}

export interface SekolahKasusItem {
  id: string;
  level: LevelKasus;
  jumlah_laporan: number;
  pelapor_independen: number;
  menunggu_admin: boolean;
  dibuka_at: string;
  ditutup_at: string | null;
  hasil_akhir: string | null;
  ringkasan_tindak_lanjut: string | null;
  sudah_dikonfirmasi_user: boolean;
  jumlah_konfirmasi: number;
}

export interface UndanganItem {
  kode: string;
  sekolah_id: string;
  peran: "guru" | "siswa";
  kelas: string | null;
  maks_pakai: number;
  dipakai: number;
  berlaku_sampai: string;
  dicabut: boolean;
  created_at: string;
}

export interface SekolahDashboardData {
  label_data: string;
  mode_simulasi_lokal: boolean;
  pesan_peringatan_standar: string;
  actor: SekolahActorInfo;
  peringatan: PeringatanItem[];
  kasus: SekolahKasusItem[];
  undangan: UndanganItem[];
}

export type SekolahDashboardResult =
  | { status: "ok"; data: SekolahDashboardData }
  | { status: "unauthenticated" }
  | { status: "forbidden"; peran: Peran };
