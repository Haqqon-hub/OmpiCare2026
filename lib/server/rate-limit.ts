import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getTurnstileSecret,
  isDemoMode,
  isProduction,
} from "@/lib/server/env";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Distributed atomic rate limiter berbasis PostgreSQL RPC `rate_limit_hit`
 * (supabase/migrations/004_rate_limit_otp.sql) agar konsisten di serverless multi-instance.
 */
export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<RateLimitResult> {
  const windowSec = Math.max(1, Math.ceil(windowMs / 1000));

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("rate_limit_hit", {
      p_key: key,
      p_max: maxRequests,
      p_window_sec: windowSec,
    });

    if (error || !data) {
      // Fail-closed jika penyimpanan rate limit gagal merespons
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.min(60, windowSec),
      };
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row || typeof row.allowed !== "boolean") {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.min(60, windowSec),
      };
    }

    return {
      allowed: row.allowed,
      remaining: Number(row.remaining ?? 0),
      retryAfterSeconds: Math.max(1, Number(row.retry_after ?? windowSec)),
    };
  } catch {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.min(60, windowSec),
    };
  }
}

/**
 * Verifikasi token Cloudflare Turnstile (fail-closed di production).
 * Hanya melewati pengecekan saat secret kosong jika non-production atau DEMO_MODE=true.
 */
export async function verifyTurnstileToken(
  token: string | undefined | null
): Promise<boolean> {
  const secret = getTurnstileSecret();
  if (!secret) {
    return !isProduction() || isDemoMode();
  }
  if (!token || token.trim().length === 0) {
    return false;
  }

  try {
    const formData = new FormData();
    formData.append("secret", secret);
    formData.append("response", token);

    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body: formData,
      }
    );
    if (!res.ok) return false;
    const json = (await res.json()) as { success?: boolean };
    return json.success === true;
  } catch {
    return false;
  }
}
