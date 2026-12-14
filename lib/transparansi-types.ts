export interface TransparansiRingkasan {
  laporan_bulan_ini: number;
  persentase_ditindaklanjuti: number;
  rata_jam_respons: number;
  dapur_slhs_aktif: number;
  total_dapur: number;
}

export interface TransparansiModerasi {
  kasus_masuk_menunggu: number;
  kasus_diverifikasi: number;
  kasus_selesai: number;
  kasus_ditolak_total: number;
  kasus_ditolak_tidak_cukup_bukti: number;
  kasus_ditolak_terindikasi_palsu: number;
  bukti_disetujui: number;
  bukti_menunggu: number;
  bukti_ditolak: number;
}

export interface ExportKasusRow {
  id: string;
  level: string;
  kecamatan: string;
  sppg_kode: string | null;
  sppg_nama: string | null;
  jumlah_laporan: number;
  jumlah_sekolah_terdampak: number;
  jumlah_tanggapan: number;
  dibuka_at: string;
  ditutup_at: string | null;
  hasil_akhir: string | null;
  is_simulasi: boolean;
}

export interface TransparansiData {
  label_sumber: string;
  mode_simulasi_lokal: boolean;
  ringkasan: TransparansiRingkasan;
  moderasi: TransparansiModerasi;
  kecamatan_options: string[];
  sampel_publik: ExportKasusRow[];
}
