import { type NextRequest } from "next/server";
import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  requestOtpSimulasiSchema,
  verifikasiOtpSimulasiSchema,
} from "@/lib/validations/auth";
import {
  apiError,
  apiOk,
  apiValidationError,
} from "@/lib/server/api-response";
import { hashPhone, maskPhone, normalizePhone } from "@/lib/server/hash";
import { checkRateLimit } from "@/lib/server/rate-limit";

interface OtpStoreItem {
  otp: string;
  expiresAt: number;
}

const otpSimulasiStore = new Map<string, OtpStoreItem>();

/**
 * Endpoint OTP Mode Simulasi / Demo (TRUST_AND_SAFETY.md §2, §12, §13).
 * Diberi penanda eksplisit `mode_simulasi: true` sesuai aturan sprint:
 * 1 nomor HP (di-hash SHA-256 + salt) = 1 akun pelapor publik, maksimal 3 request OTP per jam.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      aksi?: "minta" | "verifikasi";
      nomor_hp?: string;
      kode_otp?: string;
    };

    const aksi = body.aksi ?? (body.kode_otp ? "verifikasi" : "minta");

    if (aksi === "minta") {
      const parsed = requestOtpSimulasiSchema.safeParse(body);
      if (!parsed.success) return apiValidationError(parsed.error);

      const pHash = hashPhone(parsed.data.nomor_hp);
      const rl = checkRateLimit(`otp:${pHash}`, 3, 3600_000);
      if (!rl.allowed) {
        return apiError(
          "RATE_LIMITED",
          `Batas permintaan OTP tercapai (maksimal 3 kali per jam). Coba lagi dalam ${rl.retryAfterSeconds} detik.`,
          429
        );
      }

      const otp = String(crypto.randomInt(100000, 999999));
      otpSimulasiStore.set(pHash, {
        otp,
        expiresAt: Date.now() + 5 * 60_000,
      });

      return apiOk({
        mode_simulasi: true,
        pesan:
          "Mode Simulasi Demo: Kode OTP ditampilkan langsung di respons karena belum terhubung ke gateway SMS produksi.",
        phone_mask: maskPhone(parsed.data.nomor_hp),
        kode_otp_simulasi: otp,
        berlaku_detik: 300,
      });
    }

    const parsed = verifikasiOtpSimulasiSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);

    const normalized = normalizePhone(parsed.data.nomor_hp);
    const pHash = hashPhone(normalized);
    const record = otpSimulasiStore.get(pHash);

    if (!record || record.expiresAt < Date.now()) {
      return apiError(
        "OTP_EXPIRED",
        "Kode OTP sudah kedaluwarsa atau belum diminta. Silakan minta kode baru.",
        400
      );
    }

    if (record.otp !== parsed.data.kode_otp) {
      return apiError("OTP_INVALID", "Kode OTP tidak sesuai.", 400);
    }

    otpSimulasiStore.delete(pHash);

    const admin = createAdminClient();
    const syntheticEmail = `hp-${pHash.slice(0, 16)}@otp-simulasi.ompicare.id`;
    const deterministicSecret = crypto
      .createHmac(
        "sha256",
        process.env.SUPABASE_SERVICE_ROLE_KEY ?? "otp-fallback"
      )
      .update(pHash)
      .digest("hex")
      .slice(0, 24);
    const syntheticPassword = `Otp!${deterministicSecret}9a`;

    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id, peran")
      .eq("phone_hash", pHash)
      .maybeSingle();

    if (!existingProfile) {
      const { data: createdUser, error: createErr } =
        await admin.auth.admin.createUser({
          email: syntheticEmail,
          password: syntheticPassword,
          email_confirm: true,
          user_metadata: { peran: "publik" },
        });

      if (createErr && !createErr.message.toLowerCase().includes("already")) {
        return apiError(
          "AUTH_CREATE_FAILED",
          "Gagal menyiapkan sesi pelapor terverifikasi.",
          500
        );
      }

      if (createdUser?.user) {
        await admin.from("profiles").upsert({
          id: createdUser.user.id,
          peran: "publik",
          phone_hash: pHash,
          phone_mask: maskPhone(normalized),
          reputasi: 1.0,
        });
      }
    } else {
      await admin.auth.admin.updateUserById(existingProfile.id, {
        password: syntheticPassword,
        email_confirm: true,
      });
    }

    const supabase = await createClient();
    const { data: signInData, error: signInErr } =
      await supabase.auth.signInWithPassword({
        email: syntheticEmail,
        password: syntheticPassword,
      });

    if (signInErr || !signInData.user) {
      return apiError(
        "OTP_SESSION_FAILED",
        "Gagal mengaktifkan sesi setelah verifikasi OTP.",
        500
      );
    }

    return apiOk({
      mode_simulasi: true,
      terverifikasi: true,
      user: {
        id: signInData.user.id,
        peran: "publik",
        phone_mask: maskPhone(normalized),
      },
      access_token: signInData.session?.access_token ?? null,
    });
  } catch {
    return apiError("BAD_REQUEST", "Format permintaan tidak valid.", 400);
  }
}
