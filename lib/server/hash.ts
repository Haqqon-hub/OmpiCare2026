import "server-only";
import crypto from "node:crypto";
import type { NextRequest } from "next/server";

export function hashPhone(rawPhone: string): string {
  const normalized = normalizePhone(rawPhone);
  const salt = process.env.PHONE_HASH_SALT ?? "ompicare-default-phone-salt";
  return crypto
    .createHash("sha256")
    .update(`${salt}:${normalized}`)
    .digest("hex");
}

export function maskPhone(rawPhone: string): string {
  const normalized = normalizePhone(rawPhone);
  if (normalized.length < 6) return "08••••••";
  const prefix = normalized.slice(0, 2);
  const suffix = normalized.slice(-2);
  return `${prefix}••••••${suffix}`;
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

export function hashIpFromRequest(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");
  const rawIp = forwarded?.split(",")[0]?.trim() || realIp?.trim() || "127.0.0.1";
  const salt = process.env.IP_HASH_SALT ?? "ompicare-default-ip-salt";
  return crypto.createHash("sha256").update(`${salt}:${rawIp}`).digest("hex");
}

export function hashDevice(rawDevice: string | undefined | null, req: NextRequest): string {
  const base =
    rawDevice && rawDevice.trim().length > 0
      ? rawDevice.trim()
      : `${req.headers.get("user-agent") ?? "unknown-ua"}`;
  const salt = process.env.IP_HASH_SALT ?? "ompicare-default-device-salt";
  return crypto.createHash("sha256").update(`${salt}:dev:${base}`).digest("hex");
}
