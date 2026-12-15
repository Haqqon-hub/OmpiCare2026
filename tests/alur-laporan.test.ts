import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const {
  mockCreateAdminClient,
  mockRequireRoles,
  mockCheckRateLimit,
  mockVerifyTurnstileToken,
  mockHashDevice,
  mockHashIpFromRequest,
  mockKirimPeringatan,
  mockRekalkulasiTrust,
} = vi.hoisted(() => ({
  mockCreateAdminClient: vi.fn(),
  mockRequireRoles: vi.fn(),
  mockCheckRateLimit: vi.fn(),
  mockVerifyTurnstileToken: vi.fn(),
  mockHashDevice: vi.fn(),
  mockHashIpFromRequest: vi.fn(),
  mockKirimPeringatan: vi.fn(),
  mockRekalkulasiTrust: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mockCreateAdminClient,
}));
vi.mock("@/lib/server/auth-guard", () => ({
  requireRoles: mockRequireRoles,
}));
vi.mock("@/lib/server/rate-limit", () => ({
  checkRateLimit: mockCheckRateLimit,
  verifyTurnstileToken: mockVerifyTurnstileToken,
}));
vi.mock("@/lib/server/hash", () => ({
  hashDevice: mockHashDevice,
  hashIpFromRequest: mockHashIpFromRequest,
}));
vi.mock("@/lib/server/kasus-service", () => ({
  kirimPeringatanAntarSekolah: mockKirimPeringatan,
  rekalkulasiTrustScoreSppg: mockRekalkulasiTrust,
}));

import { POST } from "@/app/api/laporan/route";

type DbResult = { data?: unknown; error?: unknown; count?: number | null };

function createMockDb(
  queues: Record<string, DbResult[]>,
  storageFiles: string[] = []
) {
  const inserts: Record<string, Array<Record<string, unknown> | Array<Record<string, unknown>>>> = {};
  const updates: Record<string, Array<Record<string, unknown>>> = {};

  const popResult = (table: string): DbResult => {
    const q = queues[table];
    if (!q || q.length === 0) return { data: null, error: null, count: 0 };
    return q.shift() ?? { data: null, error: null, count: 0 };
  };

  const makeBuilder = (table: string) => {
    let op = "select";
    let settled: DbResult | null = null;
    const resolveRes = () => {
      if (!settled) settled = popResult(table);
      return settled;
    };

    const builder: Record<string, any> = {
      select: () => builder,
      eq: () => builder,
      not: () => builder,
      is: () => builder,
      in: () => builder,
      gte: () => builder,
      order: () => builder,
      limit: () => builder,
      insert: (payload: Record<string, unknown> | Array<Record<string, unknown>>) => {
        op = "insert";
        (inserts[table] ??= []).push(payload);
        return builder;
      },
      update: (payload: Record<string, unknown>) => {
        op = "update";
        (updates[table] ??= []).push(payload);
        return builder;
      },
      single: () => Promise.resolve(resolveRes()),
      maybeSingle: () => Promise.resolve(resolveRes()),
      then: (
        onFulfilled: (val: DbResult) => unknown,
        onRejected?: (err: unknown) => unknown
      ) => {
        const res =
          queues[table] && queues[table].length > 0
            ? resolveRes()
            : op === "insert" || op === "update"
            ? { data: null, error: null }
            : resolveRes();
        return Promise.resolve(res).then(onFulfilled, onRejected);
      },
    };
    return builder;
  };

  return {
    client: {
      from: (table: string) => makeBuilder(table),
      storage: {
        from: () => ({
          list: (_dirname: string, opts?: { search?: string }) =>
            Promise.resolve({
              data: storageFiles
                .filter((name) => !opts?.search || name === opts.search)
                .map((name) => ({ name })),
              error: null,
            }),
        }),
      },
    },
    inserts,
    updates,
  };
}

const SEKOLAH_ID = "11111111-1111-4111-8111-111111111111";
const SPPG_ID = "22222222-2222-4222-8222-222222222222";
const USER_PUBLIK_ID = "33333333-3333-4333-8333-333333333331";
const FOTO_UUID = "44444444-4444-4444-8444-444444444441";
const VALID_FOTO_PATH = `${USER_PUBLIK_ID}/2026-12-15/foto-${FOTO_UUID}.jpg`;

const makeRequest = (body: Record<string, unknown>) =>
  new NextRequest("http://localhost:3000/api/laporan", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

const makePayload = (overrides: Record<string, unknown> = {}) => ({
  sekolah_id: SEKOLAH_ID,
  tingkat: "darurat",
  kategori: ["gejala"],
  gejala: ["mual", "pusing"],
  jumlah_terdampak: 5,
  waktu_makan: new Date(Date.now() - 2 * 3600_000).toISOString(),
  catatan: "Nasi bau asam. Hubungi 081234567890.",
  bukti: [],
  persetujuan_pdp: true,
  ...overrides,
});

const defaultActor = (
  peran: "publik" | "guru" | "sekolah" | "puskesmas" = "publik",
  userId = USER_PUBLIK_ID
) => ({
  ok: true as const,
  actor: {
    userId,
    profile: {
      id: userId,
      peran,
      reputasi: 1.0,
      created_at: new Date(Date.now() - 30 * 24 * 3600_000).toISOString(),
    },
  },
});

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireRoles.mockResolvedValue(defaultActor());
  mockCheckRateLimit.mockResolvedValue({ allowed: true, remaining: 9, retryAfterSeconds: 0 });
  mockVerifyTurnstileToken.mockResolvedValue(true);
  mockHashDevice.mockReturnValue("dev-hash-1");
  mockHashIpFromRequest.mockReturnValue("ip-hash-1");
  mockKirimPeringatan.mockResolvedValue(2);
  mockRekalkulasiTrust.mockResolvedValue({ skor: 90, label: "Baik" });
});

describe("alur POST /api/laporan (Hari 3)", () => {
  it("laporan pertama membuat kasus 'masuk', menyimpan bukti pending, dan tidak membocorkan hash/identitas di response", async () => {
    const db = createMockDb({
      laporan: [
        { count: 0 }, // rate limit akun 24j
        { data: [] }, // riwayat duplikat 24j
        { data: { id: "lap-1", kode_lacak: "CD-2612-0142" }, error: null }, // insert laporan
        {
          data: [
            {
              pelapor_id: USER_PUBLIK_ID,
              skor: 1.0,
              duplikat: false,
              created_at: new Date().toISOString(),
            },
          ],
        }, // semuaLaporanKasus
      ],
      sekolah: [{ data: { id: SEKOLAH_ID, nama: "SDN 01", lat: -6.2, lng: 106.8, sppg_id: SPPG_ID }, error: null }],
      kasus: [
        { data: null }, // kasus aktif 72 jam belum ada
        { data: { id: "kasus-baru-1" }, error: null }, // insert kasus
        { data: { id: "kasus-baru-1", level: "masuk" } }, // baca level terkini
      ],
      laporan_bukti: [
        { data: [] }, // pre-check reuse bukti
        { data: null, error: null }, // insert bukti
      ],
      status_log: [{ data: null, error: null }],
    }, [`foto-${FOTO_UUID}.jpg`]);
    mockCreateAdminClient.mockReturnValue(db.client);

    const res = await POST(
      makeRequest(
        makePayload({
          bukti: [{ jenis: "foto", path_private: VALID_FOTO_PATH }],
        })
      )
    );
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json).toMatchObject({
      kode_lacak: "CD-2612-0142",
      kasus_id: "kasus-baru-1",
      level_kasus: "masuk",
      peringatan_dikirim: 0,
    });
    // Pastikan PII di catatan disensor & field sensitif tidak muncul di response
    const laporanMasuk = db.inserts.laporan?.[0] as Record<string, unknown>;
    expect(laporanMasuk.kode_lacak).toMatch(/^CD-\d{4}-\d{4}$/);
    expect(laporanMasuk.catatan).toContain("[telepon-disensor]");
    expect(db.inserts.laporan_bukti?.[0]).toEqual([
      { laporan_id: "lap-1", jenis: "foto", path_private: VALID_FOTO_PATH, moderasi: "pending" },
    ]);
    const bodyText = JSON.stringify(json);
    expect(bodyText).not.toContain("pelapor_id");
    expect(bodyText).not.toContain("device_hash");
    expect(bodyText).not.toContain("ip_hash");
    expect(bodyText).not.toContain("phone_hash");
  });

  it("laporan kedua pada SPPG sama dalam 72 jam memicu level 'sinyal' dan kirim peringatan antar-sekolah", async () => {
    mockRequireRoles.mockResolvedValue(defaultActor("guru", "user-guru-2"));
    const db = createMockDb({
      laporan: [
        { count: 0 },
        {
          data: [
            {
              pelapor_id: USER_PUBLIK_ID,
              sppg_id: SPPG_ID,
              device_hash: "dev-lain",
              ip_hash: "ip-lain",
              created_at: new Date(Date.now() - 3600_000).toISOString(),
            },
          ],
        },
        { data: { id: "lap-2", kode_lacak: "CD-2612-0288" }, error: null },
        {
          data: [
            {
              pelapor_id: USER_PUBLIK_ID,
              skor: 1.0,
              duplikat: false,
              created_at: new Date(Date.now() - 3600_000).toISOString(),
            },
            {
              pelapor_id: "user-guru-2",
              skor: 3.0,
              duplikat: false,
              created_at: new Date().toISOString(),
            },
          ],
        },
      ],
      sekolah: [{ data: { id: SEKOLAH_ID, nama: "SDN 01", lat: -6.2, lng: 106.8, sppg_id: SPPG_ID }, error: null }],
      kasus: [
        { data: { id: "kasus-aktif-72j", level: "masuk", dibuka_at: new Date(Date.now() - 2 * 3600_000).toISOString() } },
        { data: { id: "kasus-aktif-72j", level: "masuk" } },
      ],
      status_log: [{ data: null, error: null }, { data: null, error: null }],
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const res = await POST(makeRequest(makePayload()));
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json).toMatchObject({
      kasus_id: "kasus-aktif-72j",
      level_kasus: "sinyal",
      peringatan_dikirim: 2,
    });
    expect(db.updates.kasus?.[0]).toMatchObject({
      level: "sinyal",
      skor_total: 4.0,
      jumlah_laporan: 2,
      pelapor_independen: 2,
    });
    expect(mockKirimPeringatan).toHaveBeenCalledWith(
      "kasus-aktif-72j",
      SPPG_ID,
      SEKOLAH_ID
    );
    expect(db.inserts.status_log).toHaveLength(2);
    expect((db.inserts.status_log?.[1] as Record<string, unknown>).aksi).toBe("naik_level");
  });

  it("laporan duplikat (akun sama dalam 24 jam) tetap tersimpan dengan duplikat=true dan skor=0", async () => {
    const db = createMockDb({
      laporan: [
        { count: 1 },
        {
          data: [
            {
              pelapor_id: USER_PUBLIK_ID,
              sppg_id: SPPG_ID,
              device_hash: "dev-lama",
              ip_hash: "ip-lama",
              created_at: new Date(Date.now() - 1800_000).toISOString(),
            },
          ],
        },
        { data: { id: "lap-dup", kode_lacak: "CD-2612-0301" }, error: null },
        {
          data: [
            {
              pelapor_id: USER_PUBLIK_ID,
              skor: 1.0,
              duplikat: false,
              created_at: new Date(Date.now() - 1800_000).toISOString(),
            },
            {
              pelapor_id: USER_PUBLIK_ID,
              skor: 0,
              duplikat: true,
              created_at: new Date().toISOString(),
            },
          ],
        },
      ],
      sekolah: [{ data: { id: SEKOLAH_ID, nama: "SDN 01", lat: -6.2, lng: 106.8, sppg_id: SPPG_ID }, error: null }],
      kasus: [
        { data: { id: "kasus-aktif-72j", level: "masuk", dibuka_at: new Date(Date.now() - 1800_000).toISOString() } },
        { data: { id: "kasus-aktif-72j", level: "masuk" } },
      ],
      status_log: [{ data: null, error: null }],
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const res = await POST(makeRequest(makePayload()));
    expect(res.status).toBe(201);

    const inserted = db.inserts.laporan?.[0] as Record<string, unknown>;
    expect(inserted.duplikat).toBe(true);
    expect(inserted.skor).toBe(0);
  });

  it("laporan apresiasi tidak membuat kasus dan memanggil rekalkulasiTrustScoreSppg", async () => {
    const db = createMockDb({
      laporan: [
        { count: 0 },
        { data: [] },
        { data: { id: "lap-ap", kode_lacak: "CD-2612-0400" }, error: null },
      ],
      sekolah: [{ data: { id: SEKOLAH_ID, nama: "SDN 01", lat: -6.2, lng: 106.8, sppg_id: SPPG_ID }, error: null }],
      status_log: [{ data: null, error: null }],
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const res = await POST(
      makeRequest(
        makePayload({
          tingkat: "apresiasi",
          kategori: ["menu_enak"],
          gejala: [],
        })
      )
    );
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json.kasus_id).toBeNull();
    expect(db.inserts.kasus).toBeUndefined();
    expect(mockRekalkulasiTrust).toHaveBeenCalledWith(SPPG_ID);
  });

  it("laporan kualitas hanya porsi_kurang tidak membuat kasus dan skor 0", async () => {
    const db = createMockDb({
      laporan: [
        { count: 0 },
        { data: [] },
        { data: { id: "lap-pk", kode_lacak: "CD-2612-0401" }, error: null },
      ],
      sekolah: [{ data: { id: SEKOLAH_ID, nama: "SDN 01", lat: -6.2, lng: 106.8, sppg_id: SPPG_ID }, error: null }],
      status_log: [{ data: null, error: null }],
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const res = await POST(
      makeRequest(
        makePayload({
          tingkat: "kualitas",
          kategori: ["porsi_kurang"],
          gejala: [],
        })
      )
    );
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json.kasus_id).toBeNull();
    expect((db.inserts.laporan?.[0] as Record<string, unknown>).skor).toBe(0);
  });

  it("mengulang saat terjadi benturan kode_lacak (23505) dan berhasil pada percobaan berikutnya", async () => {
    const db = createMockDb({
      laporan: [
        { count: 0 },
        { data: [] },
        { data: null, error: { code: "23505", message: "duplicate key" } }, // percobaan 1 bentrok
        { data: { id: "lap-ok", kode_lacak: "CD-2612-0777" }, error: null }, // percobaan 2 berhasil
        {
          data: [
            {
              pelapor_id: USER_PUBLIK_ID,
              skor: 1.0,
              duplikat: false,
              created_at: new Date().toISOString(),
            },
          ],
        },
      ],
      sekolah: [{ data: { id: SEKOLAH_ID, nama: "SDN 01", lat: -6.2, lng: 106.8, sppg_id: SPPG_ID }, error: null }],
      kasus: [
        { data: null },
        { data: { id: "kasus-baru-2" }, error: null },
        { data: { id: "kasus-baru-2", level: "masuk" } },
      ],
      status_log: [{ data: null, error: null }],
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const res = await POST(makeRequest(makePayload()));
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json.kode_lacak).toBe("CD-2612-0777");
    expect(db.inserts.laporan).toHaveLength(2);
  });

  it("mengembalikan 500 TRACKING_CODE_COLLISION jika 8 percobaan kode_lacak terus bentrok", async () => {
    const tabrakan = Array.from({ length: 8 }, () => ({
      data: null,
      error: { code: "23505", message: "duplicate key" },
    }));
    const db = createMockDb({
      laporan: [{ count: 0 }, { data: [] }, ...tabrakan],
      sekolah: [{ data: { id: SEKOLAH_ID, nama: "SDN 01", lat: -6.2, lng: 106.8, sppg_id: SPPG_ID }, error: null }],
      kasus: [{ data: null }, { data: { id: "kasus-baru-3" }, error: null }],
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const res = await POST(makeRequest(makePayload()));
    const json = await res.json();

    expect(res.status).toBe(500);
    expect(json.error?.code).toBe("TRACKING_CODE_COLLISION");
    expect(db.inserts.laporan).toHaveLength(8);
  });

  it("menolak dengan 429 RATE_LIMITED_ACCOUNT jika akun sudah mengirim 3 laporan dalam 24 jam", async () => {
    const db = createMockDb({
      laporan: [{ count: 3 }],
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const res = await POST(makeRequest(makePayload()));
    const json = await res.json();

    expect(res.status).toBe(429);
    expect(json.error?.code).toBe("RATE_LIMITED_ACCOUNT");
  });
});
