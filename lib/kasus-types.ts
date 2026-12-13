import type {
  HasilLabRingkas,
  TanggapanSppgPublic,
  TimelineLogItem,
} from "@/lib/lacak-types";
import type {
  KategoriLaporan,
  LevelKasus,
  SlhsStatus,
} from "@/lib/supabase/types";

export interface KasusSppgPublic {
  id: string;
  kode: string;
  nama: string;
  alamat: string;
  kecamatan: string;
  slhs_status: SlhsStatus;
  skor_kepercayaan: number;
  is_simulasi: boolean;
}

export interface KasusDetailData {
  label_data: string;
  mode_simulasi_lokal: boolean;
  kasus: {
    id: string;
    level: Exclude<LevelKasus, "masuk" | "ditolak">;
    jumlah_laporan: number;
    pelapor_independen: number;
    dibuka_at: string;
    terakhir_laporan_at: string;
    ditutup_at: string | null;
    hasil_akhir: string | null;
    ringkasan_tindak_lanjut: string | null;
    kecamatan: string;
    jumlah_sekolah_terdampak: number;
    /** Hanya terisi bila level >= waspada (waspada, terkonfirmasi, selesai). */
    sppg: KasusSppgPublic | null;
    ringkasan_agregat: {
      kategori: KategoriLaporan[];
      gejala: string[];
      estimasi_terdampak_dilaporkan: number;
    };
  };
  foto_termoderasi: Array<{ id: string; url: string }>;
  tanggapan_sppg: TanggapanSppgPublic[];
  hasil_lab: HasilLabRingkas[];
  timeline: TimelineLogItem[];
}

export type KasusLookupResult =
  | { found: true; data: KasusDetailData }
  | { found: false; message: string };
