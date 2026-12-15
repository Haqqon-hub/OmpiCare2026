import { describe, it, expect, afterEach } from "vitest";
import { NextRequest } from "next/server";
import {
  deriveOtpSyntheticPassword,
  hashDevice,
  hashIpFromRequest,
  hashOtpCode,
  hashPhone,
  timingSafeEqualString,
} from "@/lib/server/hash";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

function setEnv(values: Record<string, string | undefined>) {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

describe("lib/server/hash (A5: HMAC-SHA256 & secret wajib)", () => {
  it("menghasilkan hash deterministik untuk input sama dengan secret sama", () => {
    setEnv({
      NODE_ENV: "test",
      PHONE_HASH_SALT: "secret-phone-a",
      IP_HASH_SALT: "secret-ip-a",
      DEVICE_HASH_SALT: "secret-dev-a",
      OTP_CODE_SECRET: "secret-otp-a",
      OTP_PASSWORD_SECRET: "secret-otppw-a",
    });

    const req = new NextRequest("http://localhost:3000/api/laporan", {
      headers: { "x-forwarded-for": "203.0.113.10", "user-agent": "TestUA/1.0" },
    });

    expect(hashPhone("081234567890")).toBe(hashPhone("+6281234567890"));
    expect(hashPhone("081234567890")).toMatch(/^[a-f0-9]{64}$/);
    expect(hashIpFromRequest(req)).toBe(hashIpFromRequest(req));
    expect(hashDevice("dev-abc", req)).toBe(hashDevice("dev-abc", req));
    expect(hashOtpCode("123456")).toBe(hashOtpCode("123456"));
    expect(deriveOtpSyntheticPassword("ph1")).toBe(
      deriveOtpSyntheticPassword("ph1")
    );
  });

  it("menghasilkan hash berbeda untuk secret berbeda dan memisahkan IP vs Device salt", () => {
    setEnv({
      NODE_ENV: "test",
      PHONE_HASH_SALT: "secret-phone-1",
      IP_HASH_SALT: "secret-ip-1",
      DEVICE_HASH_SALT: "secret-device-1",
    });

    const req = new NextRequest("http://localhost:3000/api/laporan", {
      headers: { "x-forwarded-for": "same-input" },
    });

    const phone1 = hashPhone("081234567890");
    const ipHash = hashIpFromRequest(req);
    const devHash = hashDevice("same-input", req);

    expect(ipHash).not.toBe(devHash);

    setEnv({ PHONE_HASH_SALT: "secret-phone-2" });
    const phone2 = hashPhone("081234567890");
    expect(phone1).not.toBe(phone2);
  });

  it("melempar error di production jika env secret kosong", () => {
    setEnv({
      NODE_ENV: "production",
      PHONE_HASH_SALT: undefined,
      IP_HASH_SALT: undefined,
      DEVICE_HASH_SALT: undefined,
      OTP_CODE_SECRET: undefined,
      OTP_PASSWORD_SECRET: undefined,
    });

    const req = new NextRequest("http://localhost:3000/api/laporan");

    expect(() => hashPhone("081234567890")).toThrow(/PHONE_HASH_SALT/);
    expect(() => hashIpFromRequest(req)).toThrow(/IP_HASH_SALT/);
    expect(() => hashDevice("dev-1", req)).toThrow(/DEVICE_HASH_SALT/);
    expect(() => hashOtpCode("654321")).toThrow(/OTP_CODE_SECRET/);
    expect(() => deriveOtpSyntheticPassword("abc")).toThrow(
      /OTP_PASSWORD_SECRET/
    );
  });

  it("timingSafeEqualString membandingkan panjang dan isi dengan benar", () => {
    expect(timingSafeEqualString("abc123", "abc123")).toBe(true);
    expect(timingSafeEqualString("abc123", "abc124")).toBe(false);
    expect(timingSafeEqualString("abc", "abcd")).toBe(false);
  });
});
