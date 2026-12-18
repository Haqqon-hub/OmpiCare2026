import type { Level } from "@/components/ui";
import type { KategoriLaporan, SlhsStatus } from "@/lib/supabase/types";

const DEFAULT_TIME_ZONE = "Asia/Jakarta";

/** Label manusiawi untuk kategori laporan. */
export const KATEGORI_LABEL: Record<KategoriLaporan, string> = {
  gejala: "Gejala setelah makan",
  basi: "Makanan basi / berbau",
  benda_asing: "Ada benda asing",
  kotor: "Ompreng / dapur kotor",
  porsi_kurang: "Porsi tidak sesuai",
  menu_enak: "Menu enak & porsi pas",
  dapur_bersih: "Dapur & penyajian bersih",
};

/** Label status SLHS yang faktual (DESIGN.md §4.6). */
export function formatSlhsLabel(status: SlhsStatus, berlaku?: string | null): string {
  if (status === "aktif") {
    if (berlaku) {
      const tgl = new Date(berlaku);
      if (!Number.isNaN(tgl.getTime())) {
        const bulanTahun = new Intl.DateTimeFormat("id-ID", {
          month: "short",
          year: "numeric",
          timeZone: DEFAULT_TIME_ZONE,
        }).format(tgl);
        return `SLHS aktif s.d. ${bulanTahun}`;
      }
    }
    return "SLHS aktif";
  }
  if (status === "segera_berakhir") return "SLHS segera berakhir";
  if (status === "kedaluwarsa") return "SLHS kedaluwarsa";
  return "Belum ada SLHS";
}

export function formatWaktuRelatif(iso: string): string {
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return "Baru saja";
  const diffMenit = Math.max(0, Math.round((Date.now() - target) / 60_000));
  if (diffMenit < 1) return "Baru saja";
  if (diffMenit < 60) return `${diffMenit} menit lalu`;
  const diffJam = Math.round(diffMenit / 60);
  if (diffJam < 24) return `${diffJam} jam lalu`;
  const diffHari = Math.round(diffJam / 24);
  if (diffHari < 30) return `${diffHari} hari lalu`;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: DEFAULT_TIME_ZONE,
  }).format(new Date(iso));
}

export function formatAngka(n: number): string {
  return new Intl.NumberFormat("id-ID").format(n);
}

export function formatDesimal(n: number): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(n);
}

export function labelSkorKepercayaan(skor: number): "Baik" | "Cukup" | "Perlu perhatian" {
  if (skor >= 80) return "Baik";
  if (skor >= 60) return "Cukup";
  return "Perlu perhatian";
}

/** Pastikan nama dapur tidak tampil di publik sebelum level Waspada. */
export function bolehTampilNamaDapur(level: Level): boolean {
  return level === "waspada" || level === "terkonfirmasi" || level === "selesai";
}

/** Format tanggal & jam ringkas bahasa Indonesia (misal "12 Des 2026, 14.30"). */
export function formatTanggalWaktu(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: DEFAULT_TIME_ZONE,
  }).format(date);
}

/** Label peran aktor untuk timeline publik (tanpa identitas pribadi). */
export const PERAN_LABEL: Record<string, string> = {
  sistem: "Sistem",
  publik: "Pelapor",
  siswa: "Siswa",
  guru: "Guru",
  sekolah: "Sekolah",
  puskesmas: "Puskesmas",
  sppg: "Dapur SPPG",
  admin: "Admin",
};
