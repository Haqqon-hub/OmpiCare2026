import { type NextRequest } from "next/server";
import { getAuthenticatedActor } from "@/lib/server/auth-guard";
import { apiOk } from "@/lib/server/api-response";

export async function GET(req: NextRequest) {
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
}
