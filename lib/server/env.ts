import "server-only";

export type ServerSecretName =
  | "PHONE_HASH_SALT"
  | "IP_HASH_SALT"
  | "DEVICE_HASH_SALT"
  | "OTP_CODE_SECRET"
  | "OTP_PASSWORD_SECRET"
  | "CRON_SECRET"
  | "SUPABASE_SERVICE_ROLE_KEY";

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function isDemoMode(): boolean {
  return process.env.DEMO_MODE === "true";
}

/**
 * Pengembalian kode OTP di respons API hanya aktif jika OTP_SIMULASI=true.
 */
export function isOtpSimulasiEnabled(): boolean {
  return process.env.OTP_SIMULASI === "true";
}

/**
 * Membaca secret server wajib. Di production melempar error keras jika kosong;
 * di development/test mengembalikan nilai lokal non-rahasia agar mudah diuji.
 */
export function getRequiredServerEnv(name: ServerSecretName): string {
  const value = process.env[name]?.trim();
  if (value) return value;

  if (isProduction()) {
    throw new Error(`Env ${name} wajib diisi di lingkungan production`);
  }

  return `dev-only-${name}`;
}

export function getCronSecret(): string | null {
  const value = process.env.CRON_SECRET?.trim();
  return value && value.length > 0 ? value : null;
}

export function getTurnstileSecret(): string | null {
  const value = process.env.TURNSTILE_SECRET_KEY?.trim();
  return value && value.length > 0 ? value : null;
}

/**
 * Validasi seluruh env server kritikal saat production.
 * Dapat dipanggil pada startup check atau endpoint sensitif.
 */
export function assertProductionServerEnv(): void {
  if (!isProduction()) return;

  const required: Array<string> = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "CRON_SECRET",
    "PHONE_HASH_SALT",
    "IP_HASH_SALT",
    "DEVICE_HASH_SALT",
    "OTP_CODE_SECRET",
    "OTP_PASSWORD_SECRET",
  ];

  const missing = required.filter((k) => !process.env[k]?.trim());
  if (missing.length > 0) {
    throw new Error(
      `Env production wajib diisi: ${missing.join(", ")}`
    );
  }
}
