import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Peran, ProfileRow } from "@/lib/supabase/types";
import { apiError } from "@/lib/server/api-response";
import type { NextRequest } from "next/server";

export interface AuthenticatedActor {
  userId: string;
  email?: string;
  profile: ProfileRow;
}

/**
 * Mengambil sesi pengguna dari cookie SSR atau header Bearer token,
 * lalu memuat profil dari database.
 */
export async function getAuthenticatedActor(
  req?: NextRequest
): Promise<AuthenticatedActor | null> {
  const admin = createAdminClient();
  let userId: string | null = null;
  let email: string | undefined;

  const authHeader = req?.headers.get("authorization");
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const { data, error } = await admin.auth.getUser(token);
      if (!error && data.user) {
        userId = data.user.id;
        email = data.user.email;
      }
    }
  }

  if (!userId) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      userId = user.id;
      email = user.email;
    }
  }

  if (!userId) return null;

  const { data: profile } = await admin
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (!profile) {
    // Buat profil default jika belum tersinkron
    const { data: created } = await admin
      .from("profiles")
      .insert({ id: userId, peran: "publik" })
      .select("*")
      .single();
    if (!created) return null;
    return { userId, email, profile: created as ProfileRow };
  }

  return {
    userId,
    email,
    profile: {
      ...(profile as ProfileRow),
      reputasi: Number(profile.reputasi),
    },
  };
}

export async function requireRoles(
  allowedRoles: Peran[],
  req?: NextRequest
): Promise<
  | { ok: true; actor: AuthenticatedActor }
  | { ok: false; response: ReturnType<typeof apiError> }
> {
  const actor = await getAuthenticatedActor(req);
  if (!actor) {
    return {
      ok: false,
      response: apiError(
        "UNAUTHORIZED",
        "Silakan masuk terlebih dahulu untuk melanjutkan aksi ini.",
        401
      ),
    };
  }

  if (!allowedRoles.includes(actor.profile.peran)) {
    return {
      ok: false,
      response: apiError(
        "FORBIDDEN",
        `Peran '${actor.profile.peran}' tidak memiliki izin untuk aksi ini.`,
        403
      ),
    };
  }

  return { ok: true, actor };
}
