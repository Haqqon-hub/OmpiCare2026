import { type NextRequest } from "next/server";
import { getAuthenticatedActor } from "@/lib/server/auth-guard";
import { apiOk } from "@/lib/server/api-response";

export async function GET(req: NextRequest) {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return apiOk({ authenticated: false, user: null });
  }

  try {
    const actor = await getAuthenticatedActor(req);
    if (!actor) {
      return apiOk({ authenticated: false, user: null });
    }

    return apiOk({
      authenticated: true,
      user: {
        id: actor.userId,
        email: actor.email ?? null,
        peran: actor.profile.peran,
        nama_tampil: actor.profile.nama_tampil,
        phone_mask: actor.profile.phone_mask,
        sekolah_id: actor.profile.sekolah_id,
        sppg_id: actor.profile.sppg_id,
        kelas: actor.profile.kelas,
      },
    });
  } catch {
    return apiOk({ authenticated: false, user: null });
  }
}
