import "server-only";
import { redirect } from "next/navigation";
import { getAuthenticatedActor } from "@/lib/server/auth-guard";
import type { Peran } from "@/lib/supabase/types";

export interface DashboardActor {
  userId: string;
  email: string | null;
  peran: Peran;
  nama_tampil: string | null;
  sppg_id: string | null;
  sekolah_id: string | null;
}

export type DashboardGuardResult =
  | { status: "unconfigured" }
  | { status: "ok"; actor: DashboardActor };

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

/**
 * Memastikan halaman dashboard hanya dapat diakses oleh peran yang diizinkan.
 * Bila env Supabase belum diisi di lokal, kembalikan status "unconfigured"
 * agar halaman tetap bisa dirender aman dengan pesan konfigurasi.
 */
export async function requireDashboardPageRoles(
  allowedRoles: Peran[],
  nextPath: string
): Promise<DashboardGuardResult> {
  if (!isSupabaseConfigured()) {
    return { status: "unconfigured" };
  }

  const actor = await getAuthenticatedActor();
  if (!actor) {
    redirect(`/masuk?next=${encodeURIComponent(nextPath)}`);
  }

  if (!allowedRoles.includes(actor.profile.peran)) {
    redirect("/?error=akses_ditolak");
  }

  return {
    status: "ok",
    actor: {
      userId: actor.userId,
      email: actor.email ?? null,
      peran: actor.profile.peran,
      nama_tampil: actor.profile.nama_tampil,
      sppg_id: actor.profile.sppg_id,
      sekolah_id: actor.profile.sekolah_id,
    },
  };
}
