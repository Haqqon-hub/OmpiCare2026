import type { Peran } from "@/lib/supabase/types";

/** Event browser internal untuk menyegarkan status sesi di SiteHeader saat masuk/keluar. */
export const AUTH_CHANGED_EVENT = "ompicare:auth-changed";

/**
 * Ringkasan sesi pengguna yang aman dikirim ke UI client.
 * Sengaja TIDAK menyertakan userId, pelapor_id, phone_hash, device_hash, atau ip_hash (AGENTS.md #3).
 */
export interface AuthSessionSummary {
  peran: Peran;
  label_identitas: string;
  email: string | null;
  phone_mask: string | null;
  kelas: string | null;
  sekolah_id: string | null;
  sppg_id: string | null;
}

export interface DemoAccountItem {
  peran: Peran;
  label: string;
  email: string;
  tujuan: string;
  deskripsi: string;
}

/**
 * Daftar email akun demo sesuai scripts/db-seed.ts (Data simulasi OmpiCare).
 * Kata sandi demo TIDAK disimpan di repo publik (lihat README.md).
 */
export const DEMO_ACCOUNTS: DemoAccountItem[] = [
  {
    peran: "sekolah",
    label: "Operator Sekolah (SDN 01 Tembalang)",
    email: "sdn01@demo.ompicare.id",
    tujuan: "/sekolah",
    deskripsi: "Pantau peringatan dini, konfirmasi kasus, dan buat kode undangan.",
  },
  {
    peran: "guru",
    label: "Guru Wali Kelas",
    email: "guru01@demo.ompicare.id",
    tujuan: "/sekolah",
    deskripsi: "Kelola undangan siswa kelas dan konfirmasi temuan sekolah.",
  },
  {
    peran: "sppg",
    label: "Pengelola Dapur SPPG",
    email: "sppg01@demo.ompicare.id",
    tujuan: "/sppg",
    deskripsi: "Lihat laporan masuk dapur dan kirim tanggapan resmi.",
  },
  {
    peran: "puskesmas",
    label: "Petugas Puskesmas",
    email: "puskesmas@demo.ompicare.id",
    tujuan: "/admin",
    deskripsi: "Tindak lanjut pemeriksaan klinis dan status kasus.",
  },
  {
    peran: "admin",
    label: "Admin Pengawas",
    email: "admin@demo.ompicare.id",
    tujuan: "/admin",
    deskripsi: "Moderasi laporan publik dan verifikasi eskalasi kasus.",
  },
  {
    peran: "publik",
    label: "Wali Murid / Publik",
    email: "ortu@demo.ompicare.id",
    tujuan: "/lapor",
    deskripsi: "Kirim laporan dengan identitas akun pelapor terverifikasi.",
  },
];

export const CONTOH_UNDANGAN_SIMULASI = [
  { kode: "GURU-SIM001", label: "Guru (aktif)" },
  { kode: "SISWA-5ASIM", label: "Siswa Kelas 5A (aktif)" },
] as const;

export interface UndanganSekolahInfo {
  id: string;
  nama: string;
  jenjang: string;
  kecamatan: string;
}

export interface UndanganDetailPublic {
  kode: string;
  peran: "guru" | "siswa";
  kelas: string | null;
  sisa_kuota: number;
  maks_pakai: number;
  berlaku_sampai: string;
  sekolah: UndanganSekolahInfo | null;
  label_data: string;
  mode_simulasi_lokal: boolean;
}

export type UndanganErrorCode =
  | "INVITE_NOT_FOUND"
  | "INVITE_REVOKED"
  | "INVITE_EXPIRED"
  | "INVITE_MAXED_OUT";

export type UndanganLookupResult =
  | { status: "valid"; undangan: UndanganDetailPublic }
  | {
      status: "invalid";
      code: UndanganErrorCode;
      kode: string;
      pesan: string;
      mode_simulasi_lokal: boolean;
    };

/** Menentukan tujuan bawaan setelah pengguna berhasil masuk berdasarkan peran. */
export function getDefaultRedirectByPeran(peran: Peran): string {
  switch (peran) {
    case "admin":
    case "puskesmas":
      return "/admin";
    case "sppg":
      return "/sppg";
    case "sekolah":
    case "guru":
      return "/sekolah";
    case "publik":
    case "siswa":
    default:
      return "/";
  }
}

/**
 * Validasi parameter ?next=... agar hanya mengarah ke path internal yang aman
 * (bukan open redirect ke domain luar atau loop kembali ke /masuk).
 */
export function sanitizeNextPath(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  if (trimmed === "/masuk" || trimmed.startsWith("/masuk?")) return null;
  return trimmed;
}
