import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const {
  mockCreateAdminClient,
  mockCreateServerClient,
  mockRequireRoles,
} = vi.hoisted(() => ({
  mockCreateAdminClient: vi.fn(),
  mockCreateServerClient: vi.fn(),
  mockRequireRoles: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mockCreateAdminClient,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: mockCreateServerClient,
}));
vi.mock("@/lib/server/auth-guard", () => ({
  requireRoles: mockRequireRoles,
}));

import { GET as getCron } from "@/app/api/cron/rekalkulasi/route";
import { POST as postLogin } from "@/app/api/auth/login/route";
import { POST as postOtp } from "@/app/api/auth/otp-simulasi/route";
import { POST as postLaporan } from "@/app/api/laporan/route";
import { POST as postKlaimUndangan } from "@/app/api/undangan/klaim/route";
import { GET as getUndanganKode } from "@/app/api/undangan/[kode]/route";
import { verifyTurnstileToken } from "@/lib/server/rate-limit";
import { hashOtpCode } from "@/lib/server/hash";
import { buktiInputSchema } from "@/lib/validations/laporan";

const ORIGINAL_ENV = { ...process.env };

function setEnv(values: Record<string, string | undefined>) {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env = {
    ...ORIGINAL_ENV,
    NODE_ENV: "test",
    PHONE_HASH_SALT: "test-phone-salt",
    IP_HASH_SALT: "test-ip-salt",
    DEVICE_HASH_SALT: "test-device-salt",
    OTP_CODE_SECRET: "test-otp-code-secret",
    OTP_PASSWORD_SECRET: "test-otp-pass-secret",
    OTP_SIMULASI: "true",
    DEMO_MODE: "false",
  };
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe("A3: Fail-closed proteksi Cron & Turnstile", () => {
  it("menolak GET /api/cron/rekalkulasi dengan 401 saat NODE_ENV=production dan CRON_SECRET kosong", async () => {
    setEnv({ NODE_ENV: "production", CRON_SECRET: undefined });

    const res = await getCron(
      new NextRequest("http://localhost:3000/api/cron/rekalkulasi")
    );
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error?.code).toBe("UNAUTHORIZED_CRON");
  });

  it("verifyTurnstileToken gagal tertutup di production saat secret kosong dan DEMO_MODE=false", async () => {
    setEnv({
      NODE_ENV: "production",
      TURNSTILE_SECRET_KEY: undefined,
      DEMO_MODE: "false",
    });

    await expect(verifyTurnstileToken("any-token")).resolves.toBe(false);

    setEnv({ DEMO_MODE: "true" });
    await expect(verifyTurnstileToken(null)).resolves.toBe(true);
  });
});

describe("A2: Batas percobaan OTP, kedaluwarsa, sekali pakai, dan gate OTP_SIMULASI", () => {
  it("menolak endpoint OTP di production saat OTP_SIMULASI tidak aktif (503)", async () => {
    setEnv({ NODE_ENV: "production", OTP_SIMULASI: "false" });

    const res = await postOtp(
      new NextRequest("http://localhost:3000/api/auth/otp-simulasi", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ aksi: "minta", nomor_hp: "081234567890" }),
      })
    );
    expect(res.status).toBe(503);
  });

  it("mengembalikan kode_otp_simulasi hanya saat OTP_SIMULASI=true", async () => {
    const otpStore = new Map<string, Record<string, unknown>>();
    mockCreateAdminClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({
        data: [{ allowed: true, remaining: 2, retry_after: 3600 }],
        error: null,
      }),
      from: (table: string) => {
        if (table === "otp_codes") {
          return {
            upsert: (row: Record<string, unknown>) => {
              otpStore.set(String(row.phone_hash), row);
              return Promise.resolve({ error: null });
            },
          };
        }
        return {};
      },
    });

    setEnv({ OTP_SIMULASI: "false" });
    const resHidden = await postOtp(
      new NextRequest("http://localhost:3000/api/auth/otp-simulasi", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ aksi: "minta", nomor_hp: "081234567890" }),
      })
    );
    expect(resHidden.status).toBe(200);
    const jsonHidden = await resHidden.json();
    expect(jsonHidden.kode_otp_simulasi).toBeUndefined();

    setEnv({ OTP_SIMULASI: "true" });
    const resShown = await postOtp(
      new NextRequest("http://localhost:3000/api/auth/otp-simulasi", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ aksi: "minta", nomor_hp: "081234567890" }),
      })
    );
    expect(resShown.status).toBe(200);
    const jsonShown = await resShown.json();
    expect(jsonShown.kode_otp_simulasi).toMatch(/^\d{6}$/);
  });

  it("mengunci kode OTP setelah 5 kali salah (percobaan ke-5 mengembalikan 429 dan menghapus kode)", async () => {
    let attempts = 0;
    let deleted = false;
    const validHash = hashOtpCode("654321");
    const expiresAt = new Date(Date.now() + 300_000).toISOString();

    mockCreateAdminClient.mockReturnValue({
      rpc: vi.fn((fnName: string) => {
        if (fnName === "rate_limit_hit") {
          return Promise.resolve({
            data: [{ allowed: true, remaining: 10, retry_after: 3600 }],
            error: null,
          });
        }
        if (fnName === "otp_record_attempt") {
          if (deleted) return Promise.resolve({ data: [], error: null });
          attempts += 1;
          return Promise.resolve({
            data: [{ code_hash: validHash, expires_at: expiresAt, attempts }],
            error: null,
          });
        }
        return Promise.resolve({ data: null, error: null });
      }),
      from: (table: string) => {
        if (table === "otp_codes") {
          return {
            delete: () => ({
              eq: () => {
                deleted = true;
                return Promise.resolve({ error: null });
              },
            }),
          };
        }
        return {};
      },
    });

    const tryWrong = () =>
      postOtp(
        new NextRequest("http://localhost:3000/api/auth/otp-simulasi", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            aksi: "verifikasi",
            nomor_hp: "081234567890",
            kode_otp: "000000",
          }),
        })
      );

    for (let i = 0; i < 4; i++) {
      const r = await tryWrong();
      expect(r.status).toBe(400);
    }

    const r5 = await tryWrong();
    expect(r5.status).toBe(429);
    expect(deleted).toBe(true);

    // Percobaan ke-6 setelah dihapus harus ditolak (kedaluwarsa / tidak ada)
    const r6 = await tryWrong();
    expect(r6.status).toBe(400);
  });

  it("menolak kode OTP kedaluwarsa dan tidak bisa dipakai dua kali", async () => {
    let activeCode: { code_hash: string; expires_at: string; attempts: number } | null =
      {
        code_hash: hashOtpCode("112233"),
        expires_at: new Date(Date.now() - 10_000).toISOString(),
        attempts: 0,
      };

    mockCreateAdminClient.mockReturnValue({
      rpc: vi.fn((fnName: string) => {
        if (fnName === "rate_limit_hit") {
          return Promise.resolve({
            data: [{ allowed: true, remaining: 10, retry_after: 3600 }],
            error: null,
          });
        }
        if (fnName === "otp_record_attempt") {
          if (!activeCode) return Promise.resolve({ data: [], error: null });
          activeCode.attempts += 1;
          return Promise.resolve({ data: [{ ...activeCode }], error: null });
        }
        return Promise.resolve({ data: null, error: null });
      }),
      from: (table: string) => {
        if (table === "otp_codes") {
          return {
            delete: () => ({
              eq: () => {
                activeCode = null;
                return Promise.resolve({ error: null });
              },
            }),
          };
        }
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: () =>
                  Promise.resolve({ data: { id: "u-1", peran: "publik" } }),
              }),
            }),
          };
        }
        return {};
      },
      auth: {
        admin: {
          getUserById: vi.fn().mockResolvedValue({
            data: { user: { id: "u-1", email: "ortu@demo.ompicare.id" } },
            error: null,
          }),
          updateUserById: vi.fn().mockResolvedValue({ error: null }),
        },
      },
    });

    mockCreateServerClient.mockResolvedValue({
      auth: {
        signInWithPassword: vi.fn().mockResolvedValue({
          data: { user: { id: "u-1" }, session: { access_token: "tok" } },
          error: null,
        }),
      },
    });

    // 1) Kode kedaluwarsa ditolak
    const resExp = await postOtp(
      new NextRequest("http://localhost:3000/api/auth/otp-simulasi", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          aksi: "verifikasi",
          nomor_hp: "081234567890",
          kode_otp: "112233",
        }),
      })
    );
    expect(resExp.status).toBe(400);

    // 2) Kode valid sukses pertama kali, lalu gagal pada pemakaian kedua
    activeCode = {
      code_hash: hashOtpCode("999999"),
      expires_at: new Date(Date.now() + 300_000).toISOString(),
      attempts: 0,
    };

    const resOk = await postOtp(
      new NextRequest("http://localhost:3000/api/auth/otp-simulasi", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          aksi: "verifikasi",
          nomor_hp: "081234567890",
          kode_otp: "999999",
        }),
      })
    );
    expect(resOk.status).toBe(200);

    const resReuse = await postOtp(
      new NextRequest("http://localhost:3000/api/auth/otp-simulasi", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          aksi: "verifikasi",
          nomor_hp: "081234567890",
          kode_otp: "999999",
        }),
      })
    );
    expect(resReuse.status).toBe(400);
  });
});

describe("A4: Validasi ketat path bukti unggahan", () => {
  const USER_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const USER_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const FILE_UUID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  const SEKOLAH_ID = "11111111-1111-4111-8111-111111111111";

  it("skema Zod menolak path traversal (..), ekstensi foto PDF, dan ketidakcocokan jenis", () => {
    expect(
      buktiInputSchema.safeParse({
        jenis: "foto",
        path_private: `${USER_A}/../secret/foto-${FILE_UUID}.jpg`,
      }).success
    ).toBe(false);

    expect(
      buktiInputSchema.safeParse({
        jenis: "foto",
        path_private: `${USER_A}/2026-12-15/foto-${FILE_UUID}.pdf`,
      }).success
    ).toBe(false);

    expect(
      buktiInputSchema.safeParse({
        jenis: "foto",
        path_private: `${USER_A}/2026-12-15/medis-${FILE_UUID}.jpg`,
      }).success
    ).toBe(false);

    expect(
      buktiInputSchema.safeParse({
        jenis: "medis",
        path_private: `${USER_A}/2026-12-15/medis-${FILE_UUID}.pdf`,
      }).success
    ).toBe(true);
  });

  it("POST /api/laporan menolak path milik user lain (403) dan file tidak ada di storage (400)", async () => {
    mockRequireRoles.mockResolvedValue({
      ok: true,
      actor: {
        userId: USER_A,
        profile: {
          id: USER_A,
          peran: "publik",
          reputasi: 1.0,
          created_at: new Date(Date.now() - 30 * 24 * 3600_000).toISOString(),
        },
      },
    });

    mockCreateAdminClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({
        data: [{ allowed: true, remaining: 9, retry_after: 3600 }],
        error: null,
      }),
      storage: {
        from: () => ({
          list: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      },
      from: () => ({
        select: () => ({
          in: () => ({ limit: () => Promise.resolve({ data: [] }) }),
        }),
      }),
    });

    const basePayload = {
      sekolah_id: SEKOLAH_ID,
      tingkat: "darurat",
      kategori: ["gejala"],
      gejala: ["mual"],
      jumlah_terdampak: 2,
      waktu_makan: new Date(Date.now() - 3600_000).toISOString(),
      persetujuan_pdp: true,
    };

    // 1) Path milik USER_B dikirim oleh USER_A -> 403
    const resOtherUser = await postLaporan(
      new NextRequest("http://localhost:3000/api/laporan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...basePayload,
          bukti: [
            {
              jenis: "foto",
              path_private: `${USER_B}/2026-12-15/foto-${FILE_UUID}.jpg`,
            },
          ],
        }),
      })
    );
    expect(resOtherUser.status).toBe(403);
    const jsonOther = await resOtherUser.json();
    expect(jsonOther.error?.code).toBe("FORBIDDEN_BUKTI_PATH");

    // 2) Path milik USER_A tapi file belum diunggah di bucket -> 400
    const resMissing = await postLaporan(
      new NextRequest("http://localhost:3000/api/laporan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...basePayload,
          bukti: [
            {
              jenis: "foto",
              path_private: `${USER_A}/2026-12-15/foto-${FILE_UUID}.jpg`,
            },
          ],
        }),
      })
    );
    expect(resMissing.status).toBe(400);
    const jsonMissing = await resMissing.json();
    expect(jsonMissing.error?.code).toBe("BUKTI_NOT_FOUND");
  });
});

describe("Rate limit endpoint publik undangan", () => {
  it("menolak 429 pada POST /api/undangan/klaim dan GET /api/undangan/[kode] saat batas IP terlampaui", async () => {
    mockCreateAdminClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({
        data: [{ allowed: false, remaining: 0, retry_after: 120 }],
        error: null,
      }),
    });

    const resKlaim = await postKlaimUndangan(
      new NextRequest("http://localhost:3000/api/undangan/klaim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kode: "GURU-SIM001",
          email: "guru@contoh.id",
          password: "Password123!",
        }),
      })
    );
    expect(resKlaim.status).toBe(429);

    const resCek = await getUndanganKode(
      new NextRequest("http://localhost:3000/api/undangan/GURU-SIM001"),
      { params: Promise.resolve({ kode: "GURU-SIM001" }) }
    );
    expect(resCek.status).toBe(429);
  });
});

describe("Status error server vs JSON invalid pada /api/auth/login", () => {
  it("mengembalikan 500 INTERNAL_ERROR saat env server kosong di production, dan 400 BAD_REQUEST saat JSON rusak", async () => {
    setEnv({ NODE_ENV: "production", IP_HASH_SALT: undefined });
    const resEnv = await postLogin(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "sdn01@demo.ompicare.id",
          password: "TestPassword123",
        }),
      })
    );
    expect(resEnv.status).toBe(500);
    const jsonEnv = await resEnv.json();
    expect(jsonEnv.error?.code).toBe("INTERNAL_ERROR");

    setEnv({ NODE_ENV: "test", IP_HASH_SALT: "test-ip-salt" });
    mockCreateAdminClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({
        data: [{ allowed: true, remaining: 19, retry_after: 3600 }],
        error: null,
      }),
    });
    const resBadJson = await postLogin(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{bukan-json",
      })
    );
    expect(resBadJson.status).toBe(400);
    const jsonBad = await resBadJson.json();
    expect(jsonBad.error?.code).toBe("BAD_REQUEST");
  });
});
