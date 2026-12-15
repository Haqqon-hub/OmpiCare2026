import "server-only";
import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { getRequiredServerEnv, type ServerSecretName } from "@/lib/server/env";

type HashSecretName = Extract<
  ServerSecretName,
  | "PHONE_HASH_SALT"
  | "IP_HASH_SALT"
  | "DEVICE_HASH_SALT"
  | "OTP_CODE_SECRET"
  | "OTP_PASSWORD_SECRET"
>;

/**
 * HMAC-SHA256 berbasis secret env wajib (fail-closed di production).
 */
export function hmacWithEnv(secretName: HashSecretName, data: string): string {
  return crypto
    .createHmac("sha256", getRequiredServerEnv(secretName))
    .update(data)
    .digest("hex");
}

/**
 * Perbandingan aman terhadap timing attack untuk string UTF-8 / hex.
 */
export function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function normalizePhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.startsWith("62")) {
    return `0${digits.slice(2)}`;
  }
  if (digits.startsWith("8")) {
    return `0${digits}`;
  }
  return digits;
}

export function hashPhone(rawPhone: string): string {
  const normalized = normalizePhone(rawPhone);
  return hmacWithEnv("PHONE_HASH_SALT", normalized);
}

export function maskPhone(rawPhone: string): string {
  const normalized = normalizePhone(rawPhone);
  if (normalized.length < 6) return "08••••••";
  const prefix = normalized.slice(0, 2);
  const suffix = normalized.slice(-2);
  return `${prefix}••••••${suffix}`;
}

export function hashIpFromRequest(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");
  const rawIp =
    forwarded?.split(",")[0]?.trim() || realIp?.trim() || "127.0.0.1";
  return hmacWithEnv("IP_HASH_SALT", rawIp);
}

export function hashDevice(
  rawDevice: string | undefined | null,
  req: NextRequest
): string {
  const base =
    rawDevice && rawDevice.trim().length > 0
      ? rawDevice.trim()
      : `${req.headers.get("user-agent") ?? "unknown-ua"}`;
  return hmacWithEnv("DEVICE_HASH_SALT", base);
}

export function hashOtpCode(otp: string): string {
  return hmacWithEnv("OTP_CODE_SECRET", otp.trim());
}

export function deriveOtpSyntheticPassword(phoneHash: string): string {
  const derived = hmacWithEnv("OTP_PASSWORD_SECRET", phoneHash).slice(0, 24);
  return `Otp!${derived}9a`;
}
