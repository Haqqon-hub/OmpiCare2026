import "server-only";
import type {
  AuthSessionSummary,
  UndanganLookupResult,
  UndanganSekolahInfo,
} from "@/lib/auth-types";
import { PERAN_LABEL } from "@/lib/format";
import { getAuthenticatedActor } from "@/lib/server/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Peran } from "@/lib/supabase/types";

function hasSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

/** Memberi tahu apakah server sedang berjalan dalam mode simulasi lokal tanpa env Supabase. */
export function isLocalSimulationMode(): boolean {
  return !hasSupabaseEnv();
}

function buildLabelIdentitas(params: {
  peran: Peran;
  namaTampil: string | null;
  kelas: string | null;
  email: string | undefined;
  phoneMask: string | null;
}): string {
  if (params.namaTampil) return params.namaTampil;
  if (params.peran === "siswa" && params.kelas) {
    return `Siswa Kelas ${params.kelas}`;
  }
  return (
    params.email ??
    params.phoneMask ??
    PERAN_LABEL[params.peran] ??
    "Pengguna OmpiCare"
  );
}

/**
 * Mengambil ringkasan sesi saat ini tanpa pernah mengembalikan userId atau field sensitif.
 */
export async function getCurrentSessionSummary(): Promise<AuthSessionSummary | null> {
  if (!hasSupabaseEnv()) return null;

  try {
    const actor = await getAuthenticatedActor();
    if (!actor) return null;

    const { profile, email } = actor;
    return {
      peran: profile.peran,
      label_identitas: buildLabelIdentitas({
        peran: profile.peran,
        namaTampil: profile.nama_tampil,
        kelas: profile.kelas,
        email,
        phoneMask: profile.phone_mask,
      }),
      email: email ?? null,
      phone_mask: profile.phone_mask ?? null,
      kelas: profile.kelas ?? null,
      sekolah_id: profile.sekolah_id ?? null,
      sppg_id: profile.sppg_id ?? null,
    };
  } catch {
    return null;
  }
}

function normalizeSekolahRelasi(
  raw: unknown,
): UndanganSekolahInfo | null {
  const item = Array.isArray(raw) ? raw[0] : raw;
  if (!item || typeof item !== "object") return null;
  const row = item as Record<string, unknown>;
  if (typeof row.id !== "string" || typeof row.nama !== "string") {
    return null;
  }
  return {
    id: row.id,
    nama: row.nama,
    jenjang: typeof row.jenjang === "string" ? row.jenjang : "SD",
    kecamatan: typeof row.kecamatan === "string" ? row.kecamatan : "-",
  };
}

function lookupFallbackUndangan(kodeUpper: string): UndanganLookupResult {
  const sekolahSimulasi: UndanganSekolahInfo = {
    id: "22222222-2222-4222-8222-222222222201",
    nama: "SDN 01 Tembalang (Simulasi)",
    jenjang: "SD",
    kecamatan: "Tembalang",
  };
  const tujuhHariKedepan = new Date(
    Date.now() + 7 * 24 * 3600_000,
  ).toISOString();

  if (kodeUpper === "GURU-SIM001") {
    return {
      status: "valid",
      undangan: {
        kode: "GURU-SIM001",
        peran: "guru",
        kelas: null,
        sisa_kuota: 1,
        maks_pakai: 1,
        berlaku_sampai: tujuhHariKedepan,
        sekolah: sekolahSimulasi,
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: true,
      },
    };
  }

  if (kodeUpper === "SISWA-5ASIM") {
    return {
      status: "valid",
      undangan: {
        kode: "SISWA-5ASIM",
        peran: "siswa",
        kelas: "5A",
        sisa_kuota: 37,
        maks_pakai: 40,
        berlaku_sampai: tujuhHariKedepan,
        sekolah: sekolahSimulasi,
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: true,
      },
    };
  }

  if (kodeUpper === "GURU-EXP999") {
    return {
      status: "invalid",
      code: "INVITE_EXPIRED",
      kode: kodeUpper,
      pesan: "Masa berlaku kode undangan ini sudah berakhir.",
      mode_simulasi_lokal: true,
    };
  }

  if (kodeUpper === "SISWA-REV888") {
    return {
      status: "invalid",
      code: "INVITE_REVOKED",
      kode: kodeUpper,
      pesan: "Kode undangan ini telah dicabut oleh pihak sekolah.",
      mode_simulasi_lokal: true,
    };
  }

  return {
    status: "invalid",
    code: "INVITE_NOT_FOUND",
    kode: kodeUpper,
    pesan: "Kode undangan tidak ditemukan.",
    mode_simulasi_lokal: true,
  };
}

/**
 * Validasi detail kode undangan untuk halaman /undangan/[kode].
 * Selaras dengan aturan GET /api/undangan/[kode] + fallback simulasi saat tanpa .env.local.
 */
export async function getUndanganByKode(
  rawKode: string,
): Promise<UndanganLookupResult> {
  let kodeUpper = "";
  try {
    kodeUpper = decodeURIComponent(rawKode).trim().toUpperCase();
  } catch {
    kodeUpper = rawKode.trim().toUpperCase();
  }

  if (!kodeUpper) {
    return {
      status: "invalid",
      code: "INVITE_NOT_FOUND",
      kode: "",
      pesan: "Kode undangan tidak ditemukan.",
      mode_simulasi_lokal: isLocalSimulationMode(),
    };
  }

  if (!hasSupabaseEnv()) {
    return lookupFallbackUndangan(kodeUpper);
  }

  try {
    const admin = createAdminClient();
    const { data: undangan } = await admin
      .from("undangan")
      .select(
        "kode, peran, kelas, maks_pakai, dipakai, berlaku_sampai, dicabut, sekolah:sekolah_id (id, nama, jenjang, kecamatan)",
      )
      .eq("kode", kodeUpper)
      .maybeSingle();

    if (!undangan) {
      return {
        status: "invalid",
        code: "INVITE_NOT_FOUND",
        kode: kodeUpper,
        pesan: "Kode undangan tidak ditemukan.",
        mode_simulasi_lokal: false,
      };
    }

    if (undangan.dicabut) {
      return {
        status: "invalid",
        code: "INVITE_REVOKED",
        kode: kodeUpper,
        pesan: "Kode undangan ini telah dicabut oleh pihak sekolah.",
        mode_simulasi_lokal: false,
      };
    }

    if (new Date(undangan.berlaku_sampai).getTime() <= Date.now()) {
      return {
        status: "invalid",
        code: "INVITE_EXPIRED",
        kode: kodeUpper,
        pesan: "Masa berlaku kode undangan ini sudah berakhir.",
        mode_simulasi_lokal: false,
      };
    }

    if (undangan.dipakai >= undangan.maks_pakai) {
      return {
        status: "invalid",
        code: "INVITE_MAXED_OUT",
        kode: kodeUpper,
        pesan: "Batas penggunaan kode undangan ini telah habis.",
        mode_simulasi_lokal: false,
      };
    }

    const peranValid: "guru" | "siswa" =
      undangan.peran === "guru" ? "guru" : "siswa";

    return {
      status: "valid",
      undangan: {
        kode: undangan.kode,
        peran: peranValid,
        kelas: undangan.kelas,
        sisa_kuota: Math.max(0, undangan.maks_pakai - undangan.dipakai),
        maks_pakai: undangan.maks_pakai,
        berlaku_sampai: undangan.berlaku_sampai,
        sekolah: normalizeSekolahRelasi(undangan.sekolah),
        label_data: "Data simulasi OmpiCare",
        mode_simulasi_lokal: false,
      },
    };
  } catch {
    return lookupFallbackUndangan(kodeUpper);
  }
}
