import type { KategoriLaporan, Peran, TingkatLaporan } from "@/lib/supabase/types";

export interface PelaporSessionInfo {
  peran: Peran;
  label_identitas: string;
  sekolah_id: string | null;
}

/**
 * Sekolah untuk form lapor. Sengaja TIDAK membawa nama dapur SPPG:
 * di langkah 1 nama dapur disembunyikan sampai terverifikasi (DESIGN.md §4.4).
 */
export interface SekolahLapor {
  id: string;
  npsn: string;
  nama: string;
  jenjang: string;
  kecamatan: string;
  lat: number | null;
  lng: number | null;
  punya_sppg: boolean;
  jarak_km?: number | null;
}

export interface LokasiPelapor {
  lat: number;
  lng: number;
}

export type HariMakan = "hari_ini" | "kemarin";

export interface LaporFormState {
  sekolah: SekolahLapor | null;
  lokasi: LokasiPelapor | null;
  kategori: KategoriLaporan[];
  gejala: string[];
  jumlahTerdampak: number;
  hariMakan: HariMakan;
  jamMakan: string;
  catatan: string;
  foto: File | null;
  buktiMedis: File | null;
  setujuPdp: boolean;
}

export type GrupKategori = {
  tingkat: TingkatLaporan;
  judul: string;
  deskripsi: string;
  tone: "danger" | "warning" | "primary";
  items: Array<{ value: KategoriLaporan; label: string }>;
};

export const GRUP_KATEGORI: GrupKategori[] = [
  {
    tingkat: "darurat",
    judul: "Darurat",
    deskripsi: "Ada anak yang merasa tidak enak badan setelah makan.",
    tone: "danger",
    items: [{ value: "gejala", label: "Ada gejala setelah makan" }],
  },
  {
    tingkat: "kualitas",
    judul: "Kualitas",
    deskripsi: "Makanan atau wadahnya tidak sesuai standar.",
    tone: "warning",
    items: [
      { value: "basi", label: "Basi / berbau" },
      { value: "benda_asing", label: "Benda asing" },
      { value: "kotor", label: "Ompreng / dapur kotor" },
      { value: "porsi_kurang", label: "Porsi kurang" },
    ],
  },
  {
    tingkat: "apresiasi",
    judul: "Apresiasi",
    deskripsi: "Makanan hari ini baik? Apresiasimu menambah skor kepercayaan dapur.",
    tone: "primary",
    items: [
      { value: "menu_enak", label: "Menu enak & porsi pas" },
      { value: "dapur_bersih", label: "Dapur bersih" },
    ],
  },
];

export const KATEGORI_APRESIASI: KategoriLaporan[] = ["menu_enak", "dapur_bersih"];

export const DAFTAR_GEJALA = [
  { value: "mual", label: "Mual" },
  { value: "muntah", label: "Muntah" },
  { value: "diare", label: "Diare" },
  { value: "pusing", label: "Pusing" },
  { value: "ruam", label: "Ruam / gatal" },
];

export const MAKS_CATATAN = 500;

/** Tingkat laporan ditentukan dari kategori yang dipilih: darurat > kualitas > apresiasi. */
export function tentukanTingkat(kategori: KategoriLaporan[]): TingkatLaporan | null {
  if (kategori.length === 0) return null;
  if (kategori.includes("gejala")) return "darurat";
  if (kategori.some((k) => !KATEGORI_APRESIASI.includes(k))) return "kualitas";
  return "apresiasi";
}

/** Gabungkan pilihan hari + jam makan menjadi ISO datetime. */
export function hitungWaktuMakan(hari: HariMakan, jam: string): Date | null {
  const match = /^(\d{2}):(\d{2})$/.exec(jam);
  if (!match) return null;
  const d = new Date();
  if (hari === "kemarin") d.setDate(d.getDate() - 1);
  d.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return d;
}

export function jamSekarang(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** Jarak garis lurus (km) untuk mengurutkan sekolah terdekat di client. */
export function jarakKm(a: LokasiPelapor, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)) * 10) / 10;
}
