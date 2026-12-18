import { type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loginEmailSchema } from "@/lib/validations/auth";
import {
  apiError,
  apiOk,
  apiValidationError,
} from "@/lib/server/api-response";
import { hashIpFromRequest, hmacWithEnv } from "@/lib/server/hash";
import { checkRateLimit } from "@/lib/server/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ipHash = hashIpFromRequest(req);
    const rlIp = await checkRateLimit(`login:ip:${ipHash}`, 20, 3600_000);
    if (!rlIp.allowed) {
      return apiError(
        "RATE_LIMITED",
        `Terlalu banyak percobaan masuk dari jaringan ini. Coba lagi dalam ${rlIp.retryAfterSeconds} detik.`,
        429
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError("BAD_REQUEST", "Format permintaan tidak valid.", 400);
    }
    const parsed = loginEmailSchema.safeParse(body);
    if (!parsed.success) {
      return apiValidationError(parsed.error);
    }

    const emailKey = hmacWithEnv(
      "IP_HASH_SALT",
      `login-email:${parsed.data.email.toLowerCase()}`
    );
    const rlEmail = await checkRateLimit(`login:email:${emailKey}`, 10, 900_000);
    if (!rlEmail.allowed) {
      return apiError(
        "RATE_LIMITED",
        `Terlalu banyak percobaan masuk untuk email ini. Coba lagi dalam ${rlEmail.retryAfterSeconds} detik.`,
        429
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (error || !data.user) {
      return apiError(
        "INVALID_CREDENTIALS",
        "Email atau kata sandi tidak sesuai.",
        401
      );
    }

    const admin = createAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("id, peran, nama_tampil, phone_mask, sekolah_id, sppg_id, kelas")
      .eq("id", data.user.id)
      .maybeSingle();

    return apiOk({
      user: {
        id: data.user.id,
        email: data.user.email,
        peran: profile?.peran ?? "publik",
        nama_tampil: profile?.nama_tampil ?? null,
        phone_mask: profile?.phone_mask ?? null,
        sekolah_id: profile?.sekolah_id ?? null,
        sppg_id: profile?.sppg_id ?? null,
        kelas: profile?.kelas ?? null,
      },
      access_token: data.session?.access_token ?? null,
    });
  } catch {
    return apiError(
      "INTERNAL_ERROR",
      "Terjadi kesalahan pada layanan autentikasi server.",
      500
    );
  }
}
