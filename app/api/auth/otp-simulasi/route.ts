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
import { isOtpSimulasiEnabled, isProduction } from "@/lib/server/env";
import {
  deriveOtpSyntheticPassword,
  hashIpFromRequest,
  hashOtpCode,
  hashPhone,
  maskPhone,
  normalizePhone,
  timingSafeEqualString,
} from "@/lib/server/hash";
import { checkRateLimit } from "@/lib/server/rate-limit";

const MAX_OTP_ATTEMPTS = 5;
const OTP_TTL_MS = 5 * 60_000;

/**
 * Endpoint OTP Mode Simulasi / Demo (TRUST_AND_SAFETY.md §2, §12, §13).
 * - Disimpan ter-hash (HMAC-SHA256) di tabel `otp_codes` (bukan memori proses).
 * - Maksimal 5 percobaan verifikasi per kode OTP, dibandingkan dengan timingSafeEqual.
 * - Kode OTP hanya dikembalikan di respons jika `OTP_SIMULASI=true`.
 * - Di production tanpa `OTP_SIMULASI=true`, endpoint menolak (503) sampai gateway SMS nyata dipasang.
 */
export async function POST(req: NextRequest) {
  try {
    const simulasiAktif = isOtpSimulasiEnabled();
    if (isProduction() && !simulasiAktif) {
      return apiError(
        "OTP_PROVIDER_NOT_CONFIGURED",
        "Layanan OTP SMS produksi belum dikonfigurasi pada server ini.",
        503
      );
    }

    let body: {
      aksi?: "minta" | "verifikasi";
      nomor_hp?: string;
      kode_otp?: string;
    };
    try {
      body = (await req.json()) as {
        aksi?: "minta" | "verifikasi";
        nomor_hp?: string;
        kode_otp?: string;
      };
    } catch {
      return apiError("BAD_REQUEST", "Format permintaan tidak valid.", 400);
    }

    const aksi = body.aksi ?? (body.kode_otp ? "verifikasi" : "minta");
    const ipHash = hashIpFromRequest(req);
    const admin = createAdminClient();

    if (aksi === "minta") {
      const rlIp = await checkRateLimit(`otp:minta:ip:${ipHash}`, 20, 3600_000);
      if (!rlIp.allowed) {
        return apiError(
          "RATE_LIMITED",
          `Terlalu banyak permintaan OTP dari jaringan ini. Coba lagi dalam ${rlIp.retryAfterSeconds} detik.`,
          429
        );
      }

      const parsed = requestOtpSimulasiSchema.safeParse(body);
      if (!parsed.success) return apiValidationError(parsed.error);

      const pHash = hashPhone(parsed.data.nomor_hp);
      const rlPhone = await checkRateLimit(`otp:minta:${pHash}`, 3, 3600_000);
      if (!rlPhone.allowed) {
        return apiError(
          "RATE_LIMITED",
          `Batas permintaan OTP tercapai (maksimal 3 kali per jam). Coba lagi dalam ${rlPhone.retryAfterSeconds} detik.`,
          429
        );
      }

      // Gunakan rentang 0..999999 penuh (randomInt batas atas eksklusif)
      const otp = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
      const expiresAtIso = new Date(Date.now() + OTP_TTL_MS).toISOString();

      const { error: upsertErr } = await admin.from("otp_codes").upsert({
        phone_hash: pHash,
        code_hash: hashOtpCode(otp),
        expires_at: expiresAtIso,
        attempts: 0,
      });

      if (upsertErr) {
        return apiError(
          "OTP_STORE_FAILED",
          "Gagal menyiapkan kode OTP. Silakan coba sesaat lagi.",
          500
        );
      }

      return apiOk({
        mode_simulasi: simulasiAktif,
        pesan: simulasiAktif
          ? "Mode Simulasi Demo: Kode OTP ditampilkan langsung di respons karena belum terhubung ke gateway SMS produksi."
          : "Kode OTP telah dibuat dan berlaku selama 5 menit.",
        phone_mask: maskPhone(parsed.data.nomor_hp),
        ...(simulasiAktif ? { kode_otp_simulasi: otp } : {}),
        berlaku_detik: OTP_TTL_MS / 1000,
      });
    }

    // Aksi verifikasi OTP
    const rlVerifIp = await checkRateLimit(
      `otp:verif:ip:${ipHash}`,
      20,
      3600_000
    );
    if (!rlVerifIp.allowed) {
      return apiError(
        "RATE_LIMITED",
        `Terlalu banyak percobaan verifikasi OTP dari jaringan ini. Coba lagi dalam ${rlVerifIp.retryAfterSeconds} detik.`,
        429
      );
    }

    const parsed = verifikasiOtpSimulasiSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);

    const normalized = normalizePhone(parsed.data.nomor_hp);
    const pHash = hashPhone(normalized);

    const rlVerifPhone = await checkRateLimit(
      `otp:verif:phone:${pHash}`,
      15,
      3600_000
    );
    if (!rlVerifPhone.allowed) {
      return apiError(
        "RATE_LIMITED",
        `Terlalu banyak percobaan verifikasi untuk nomor ini. Coba lagi dalam ${rlVerifPhone.retryAfterSeconds} detik.`,
        429
      );
    }

    // Catat percobaan secara atomik di database sebelum membandingkan kode
    const { data: attemptData, error: attemptErr } = await admin.rpc(
      "otp_record_attempt",
      { p_phone_hash: pHash }
    );

    if (attemptErr) {
      return apiError(
        "OTP_VERIFY_FAILED",
        "Gagal memproses verifikasi OTP. Silakan coba sesaat lagi.",
        500
      );
    }

    const record = Array.isArray(attemptData) ? attemptData[0] : attemptData;

    if (!record) {
      return apiError(
        "OTP_EXPIRED",
        "Kode OTP sudah kedaluwarsa atau belum diminta. Silakan minta kode baru.",
        400
      );
    }

    if (new Date(record.expires_at).getTime() <= Date.now()) {
      await admin.from("otp_codes").delete().eq("phone_hash", pHash);
      return apiError(
        "OTP_EXPIRED",
        "Kode OTP sudah kedaluwarsa atau belum diminta. Silakan minta kode baru.",
        400
      );
    }

    if (Number(record.attempts) > MAX_OTP_ATTEMPTS) {
      await admin.from("otp_codes").delete().eq("phone_hash", pHash);
      return apiError(
        "OTP_MAX_ATTEMPTS",
        "Terlalu banyak percobaan kode OTP salah. Silakan minta kode baru.",
        429
      );
    }

    const candidateHash = hashOtpCode(parsed.data.kode_otp);
    const isMatch = timingSafeEqualString(
      String(record.code_hash),
      candidateHash
    );

    if (!isMatch) {
      if (Number(record.attempts) >= MAX_OTP_ATTEMPTS) {
        await admin.from("otp_codes").delete().eq("phone_hash", pHash);
        return apiError(
          "OTP_MAX_ATTEMPTS",
          "Terlalu banyak percobaan kode OTP salah. Silakan minta kode baru.",
          429
        );
      }
      return apiError(
        "OTP_INVALID",
        `Kode OTP tidak sesuai. Sisa percobaan: ${MAX_OTP_ATTEMPTS - Number(record.attempts)}.`,
        400
      );
    }

    // Kode cocok -> hapus segera agar benar-benar satu kali pakai
    await admin.from("otp_codes").delete().eq("phone_hash", pHash);

    const syntheticEmail = `hp-${pHash.slice(0, 16)}@otp-simulasi.ompicare.id`;
    const syntheticPassword = deriveOtpSyntheticPassword(pHash);

    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id, peran")
      .eq("phone_hash", pHash)
      .maybeSingle();

    // Profil lama (mis. akun ortu hasil seed) memakai email aslinya, bukan syntheticEmail,
    // sehingga sesi harus dibuat dengan email yang benar-benar terdaftar di auth.
    let signInEmail = syntheticEmail;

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
      const { data: existingUser } = await admin.auth.admin.getUserById(
        existingProfile.id
      );
      const existingEmail = existingUser?.user?.email?.trim();
      if (!existingEmail) {
        return apiError(
          "OTP_SESSION_FAILED",
          "Gagal mengaktifkan sesi setelah verifikasi OTP.",
          500
        );
      }
      signInEmail = existingEmail;

      await admin.auth.admin.updateUserById(existingProfile.id, {
        password: syntheticPassword,
        email_confirm: true,
      });
    }

    const supabase = await createClient();
    const { data: signInData, error: signInErr } =
      await supabase.auth.signInWithPassword({
        email: signInEmail,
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
      mode_simulasi: simulasiAktif,
      terverifikasi: true,
      user: {
        id: signInData.user.id,
        peran: "publik",
        phone_mask: maskPhone(normalized),
      },
      access_token: signInData.session?.access_token ?? null,
    });
  } catch {
    return apiError(
      "INTERNAL_ERROR",
      "Terjadi kesalahan pada layanan OTP server.",
      500
    );
  }
}
