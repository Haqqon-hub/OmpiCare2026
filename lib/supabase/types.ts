export type Peran =
  | "publik"
  | "siswa"
  | "guru"
  | "sekolah"
  | "puskesmas"
  | "sppg"
  | "admin";

export type TingkatLaporan = "darurat" | "kualitas" | "apresiasi";

export type KategoriLaporan =
  | "gejala"
  | "basi"
  | "benda_asing"
  | "kotor"
  | "porsi_kurang"
  | "menu_enak"
  | "dapur_bersih";

export type LevelKasus =
  | "masuk"
  | "sinyal"
  | "waspada"
  | "terkonfirmasi"
  | "selesai"
  | "ditolak";

export type SlhsStatus =
  | "aktif"
  | "segera_berakhir"
  | "tidak_ada"
  | "kedaluwarsa";

export type ModerasiStatus = "pending" | "disetujui" | "ditolak";

export interface SppgRow {
  id: string;
  kode: string;
  nama: string;
  alamat: string;
  kecamatan: string;
  lat: number;
  lng: number;
  slhs_status: SlhsStatus;
  slhs_berlaku: string | null;
  skor_kepercayaan: number;
  is_simulasi: boolean;
  created_at: string;
}

export interface SekolahRow {
  id: string;
  npsn: string;
  nama: string;
  jenjang: string;
  alamat: string;
  kecamatan: string;
  lat: number;
  lng: number;
  sppg_id: string | null;
  terverifikasi: boolean;
  is_simulasi: boolean;
  created_at: string;
}

export interface ProfileRow {
  id: string;
  peran: Peran;
  nama_tampil: string | null;
  phone_hash: string | null;
  phone_mask: string | null;
  sekolah_id: string | null;
  sppg_id: string | null;
  kelas: string | null;
  reputasi: number;
  created_at: string;
}

export interface UndanganRow {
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

export interface KasusRow {
  id: string;
  sppg_id: string;
  level: LevelKasus;
  skor_total: number;
  jumlah_laporan: number;
  pelapor_independen: number;
  menunggu_admin: boolean;
  dibuka_at: string;
  terakhir_laporan_at: string;
  ditutup_at: string | null;
  hasil_akhir: "terbukti" | "tidak_terbukti" | "perbaikan_selesai" | null;
  ringkasan_tindak_lanjut: string | null;
}

export interface LaporanRow {
  id: string;
  kode_lacak: string;
  pelapor_id: string;
  sekolah_id: string;
  sppg_id: string;
  kasus_id: string | null;
  tingkat: TingkatLaporan;
  kategori: KategoriLaporan[];
  gejala: string[];
  jumlah_terdampak: number | null;
  waktu_makan: string;
  catatan: string | null;
  ada_bukti_medis: boolean;
  jarak_km: number | null;
  device_hash: string | null;
  ip_hash: string | null;
  skor: number;
  duplikat: boolean;
  alasan_tolak: "terindikasi_palsu" | "tidak_cukup_bukti" | null;
  persetujuan_pdp: boolean;
  created_at: string;
}

export interface LaporanBuktiRow {
  id: string;
  laporan_id: string;
  jenis: "foto" | "medis";
  path_private: string;
  path_public: string | null;
  moderasi: ModerasiStatus;
  catatan_moderasi: string | null;
  dimoderasi_oleh: string | null;
  created_at: string;
}

export interface KonfirmasiRow {
  id: string;
  kasus_id: string;
  oleh: string;
  peran: Peran;
  catatan: string | null;
  created_at: string;
}

export interface HasilLabRow {
  id: string;
  kasus_id: string;
  diunggah_oleh: string;
  positif: boolean;
  ringkasan: string;
  dokumen_path: string | null;
  is_simulasi: boolean;
  created_at: string;
}

export interface TanggapanSppgRow {
  id: string;
  kasus_id: string;
  oleh: string;
  isi: string;
  lampiran: string[];
  disembunyikan: boolean;
  alasan_sembunyi: string | null;
  created_at: string;
}

export interface PeringatanRow {
  id: string;
  kasus_id: string;
  sekolah_id: string;
  dikirim_at: string;
  diperiksa_at: string | null;
  diperiksa_oleh: string | null;
}

export interface PersetujuanRow {
  id: string;
  kasus_id: string;
  aksi: LevelKasus;
  hasil_akhir: string | null;
  alasan: string;
  diajukan_oleh: string;
  disetujui_oleh: string | null;
  status: "pending" | "disetujui" | "dibatalkan";
  created_at: string;
}

export interface StatusLogRow {
  id: number;
  kasus_id: string | null;
  laporan_id: string | null;
  aktor_id: string | null;
  aktor_peran: Peran | null;
  aksi: string;
  dari: string | null;
  ke: string | null;
  alasan: string | null;
  created_at: string;
}
