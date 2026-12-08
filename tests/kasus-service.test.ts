import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockCreateAdminClient } = vi.hoisted(() => ({
  mockCreateAdminClient: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mockCreateAdminClient,
}));

import {
  kirimPeringatanAntarSekolah,
  rekalkulasiReputasiPelapor,
  rekalkulasiReputasiSemuaPelaporKasus,
  rekalkulasiTrustScoreSppg,
} from "@/lib/server/kasus-service";

type QueryResult = { data?: unknown; error?: unknown; count?: number | null };

interface MockDbConfig {
  queues: Record<string, QueryResult[]>;
}

function createMockSupabase(config: MockDbConfig) {
  const sppgUpdates: Array<Record<string, unknown>> = [];
  const profileUpdates: Array<Record<string, unknown>> = [];
  const peringatanUpserts: Array<{
    rows: Array<Record<string, unknown>>;
    options: Record<string, unknown>;
  }> = [];
  const queryCalls: Array<{ table: string; op: string; arg?: unknown }> = [];

  const nextResult = (table: string): QueryResult => {
    const queue = config.queues[table];
    if (!queue || queue.length === 0) return { data: null, error: null, count: 0 };
    return queue.shift() ?? { data: null, error: null, count: 0 };
  };

  const makeBuilder = (table: string) => {
    let op = "select";
    let settledResult: QueryResult | null = null;

    const getResult = () => {
      if (!settledResult) settledResult = nextResult(table);
      return settledResult;
    };

    const builder: Record<string, any> = {
      select: () => builder,
      eq: (col: string, val: unknown) => {
        queryCalls.push({ table, op: `eq:${col}`, arg: val });
        return builder;
      },
      in: (col: string, val: unknown) => {
        queryCalls.push({ table, op: `in:${col}`, arg: val });
        return builder;
      },
      gte: () => builder,
      not: () => builder,
      order: () => builder,
      maybeSingle: () => Promise.resolve(getResult()),
      update: (payload: Record<string, unknown>) => {
        op = "update";
        if (table === "sppg") sppgUpdates.push(payload);
        if (table === "profiles") profileUpdates.push(payload);
        return builder;
      },
      upsert: (
        rows: Array<Record<string, unknown>>,
        options: Record<string, unknown>
      ) => {
        op = "upsert";
        if (table === "peringatan") peringatanUpserts.push({ rows, options });
        return builder;
      },
      then: (
        onFulfilled: (value: QueryResult) => unknown,
        onRejected?: (reason: unknown) => unknown
      ) => {
        const res = op === "update" ? { data: null, error: null } : getResult();
        return Promise.resolve(res).then(onFulfilled, onRejected);
      },
    };
    return builder;
  };

  const client = {
    from: (table: string) => makeBuilder(table),
  };

  return {
    client,
    sppgUpdates,
    profileUpdates,
    peringatanUpserts,
    queryCalls,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("kasus-service.ts — rekalkulasiTrustScoreSppg()", () => {
  it("mengembalikan skor 0 dan label 'Perlu perhatian' jika SPPG tidak ditemukan", async () => {
    const db = createMockSupabase({
      queues: { sppg: [{ data: null }] },
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const hasil = await rekalkulasiTrustScoreSppg("sppg-hilang");
    expect(hasil).toEqual({ skor: 0, label: "Perlu perhatian" });
    expect(db.sppgUpdates).toHaveLength(0);
  });

  it("slhs_berlaku 10 hari lagi dievaluasi dinamis sebagai 'segera_berakhir' (25 poin)", async () => {
    const sepuluhHariLagi = new Date(Date.now() + 10 * 24 * 3600_000).toISOString();
    const db = createMockSupabase({
      queues: {
        sppg: [{ data: { id: "sppg-1", slhs_status: "aktif", slhs_berlaku: sepuluhHariLagi } }],
        kasus: [{ data: [] }],
        laporan: [{ count: 0 }],
      },
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const hasil = await rekalkulasiTrustScoreSppg("sppg-1");
    // 25 (SLHS segera berakhir) + 30 (tanpa insiden) + 20 (tanpa kasus) + 0 = 75
    expect(hasil).toEqual({ skor: 75, label: "Cukup" });
    expect(db.sppgUpdates).toEqual([{ skor_kepercayaan: 75 }]);
  });

  it("slhs_berlaku sudah lewat dievaluasi sebagai 'kedaluwarsa' (0 poin)", async () => {
    const kemarin = new Date(Date.now() - 24 * 3600_000).toISOString();
    const db = createMockSupabase({
      queues: {
        sppg: [{ data: { id: "sppg-1", slhs_status: "aktif", slhs_berlaku: kemarin } }],
        kasus: [{ data: [] }],
        laporan: [{ count: 0 }],
      },
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const hasil = await rekalkulasiTrustScoreSppg("sppg-1");
    // 0 + 30 + 20 + 0 = 50
    expect(hasil).toEqual({ skor: 50, label: "Perlu perhatian" });
    expect(db.sppgUpdates).toEqual([{ skor_kepercayaan: 50 }]);
  });

  it("kasus Waspada tanpa tanggapan SPPG terkena penalti responsivitas (999 jam → 0 poin respons)", async () => {
    const db = createMockSupabase({
      queues: {
        sppg: [{ data: { id: "sppg-1", slhs_status: "aktif", slhs_berlaku: null } }],
        kasus: [
          {
            data: [
              {
                id: "kasus-1",
                level: "waspada",
                hasil_akhir: null,
                dibuka_at: new Date(Date.now() - 5 * 3600_000).toISOString(),
              },
            ],
          },
        ],
        tanggapan_sppg: [{ data: [] }],
        laporan: [{ count: 0 }],
      },
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const hasil = await rekalkulasiTrustScoreSppg("sppg-1");
    // 40 (SLHS) + 20 (30 - 10 Waspada) + 0 (999 jam >= 72 jam) + 0 = 60
    expect(hasil).toEqual({ skor: 60, label: "Cukup" });
    expect(db.sppgUpdates).toEqual([{ skor_kepercayaan: 60 }]);
  });

  it("dapur menanggapi dalam 5 jam + 6 apresiasi → responsivitas 20 poin + apresiasi 3 poin", async () => {
    const dibuka = new Date(Date.now() - 10 * 3600_000);
    const ditanggapi = new Date(dibuka.getTime() + 5 * 3600_000);
    const db = createMockSupabase({
      queues: {
        sppg: [{ data: { id: "sppg-1", slhs_status: "aktif", slhs_berlaku: null } }],
        kasus: [
          {
            data: [
              {
                id: "kasus-1",
                level: "waspada",
                hasil_akhir: null,
                dibuka_at: dibuka.toISOString(),
              },
            ],
          },
        ],
        tanggapan_sppg: [
          { data: [{ kasus_id: "kasus-1", created_at: ditanggapi.toISOString() }] },
        ],
        laporan: [{ count: 6 }],
      },
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const hasil = await rekalkulasiTrustScoreSppg("sppg-1");
    // 40 + 20 + 20 + 3 = 83
    expect(hasil).toEqual({ skor: 83, label: "Baik" });
    expect(db.sppgUpdates).toEqual([{ skor_kepercayaan: 83 }]);
  });
});

describe("kasus-service.ts — kirimPeringatanAntarSekolah()", () => {
  it("mengirim peringatan ke sekolah lain pada SPPG yang sama dan mengecualikan sekolah pelapor", async () => {
    const db = createMockSupabase({
      queues: {
        sekolah: [{ data: [{ id: "S1" }, { id: "S2" }, { id: "S3" }] }],
        peringatan: [{ data: [{ id: "P1" }, { id: "P2" }] }],
      },
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const jumlah = await kirimPeringatanAntarSekolah("K1", "D1", "S1");
    expect(jumlah).toBe(2);
    expect(db.peringatanUpserts).toEqual([
      {
        rows: [
          { kasus_id: "K1", sekolah_id: "S2" },
          { kasus_id: "K1", sekolah_id: "S3" },
        ],
        options: { onConflict: "kasus_id,sekolah_id", ignoreDuplicates: true },
      },
    ]);
  });

  it("jika SPPG hanya melayani 1 sekolah, sekolah tersebut tetap menerima peringatan", async () => {
    const db = createMockSupabase({
      queues: {
        sekolah: [{ data: [{ id: "S1" }] }],
        peringatan: [{ data: [{ id: "P1" }] }],
      },
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const jumlah = await kirimPeringatanAntarSekolah("K1", "D1", "S1");
    expect(jumlah).toBe(1);
    expect(db.peringatanUpserts[0]?.rows).toEqual([
      { kasus_id: "K1", sekolah_id: "S1" },
    ]);
  });

  it("jika tidak ada sekolah di bawah SPPG, return 0 tanpa upsert", async () => {
    const db = createMockSupabase({
      queues: { sekolah: [{ data: [] }] },
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const jumlah = await kirimPeringatanAntarSekolah("K1", "D1", "S1");
    expect(jumlah).toBe(0);
    expect(db.peringatanUpserts).toHaveLength(0);
  });
});

describe("kasus-service.ts — rekalkulasiReputasiPelapor() & semua pelapor kasus", () => {
  it("pelapor tanpa riwayat laporan terhubung kasus mengembalikan 1.0", async () => {
    const db = createMockSupabase({
      queues: { laporan: [{ data: [] }] },
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const rep = await rekalkulasiReputasiPelapor("user-baru");
    expect(rep).toBe(1.0);
    expect(db.profileUpdates).toHaveLength(0);
  });

  it("2 kasus terverifikasi + 1 ditolak palsu = 0.95; tolak biasa & tidak_terbukti diabaikan", async () => {
    const db = createMockSupabase({
      queues: {
        laporan: [
          {
            data: [
              { kasus_id: "K1", duplikat: false },
              { kasus_id: "K2", duplikat: false },
              { kasus_id: "K3", duplikat: false },
              { kasus_id: "K4", duplikat: false },
              { kasus_id: "K5", duplikat: false },
            ],
          },
        ],
        kasus: [
          {
            data: [
              { id: "K1", level: "waspada", hasil_akhir: null }, // +0.1
              { id: "K2", level: "terkonfirmasi", hasil_akhir: null }, // +0.1
              { id: "K3", level: "ditolak", hasil_akhir: null }, // palsu -> -0.25
              { id: "K4", level: "ditolak", hasil_akhir: null }, // tidak cukup bukti -> 0
              { id: "K5", level: "selesai", hasil_akhir: "tidak_terbukti" }, // 0
            ],
          },
        ],
        status_log: [{ data: [{ kasus_id: "K3" }] }],
      },
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    const rep = await rekalkulasiReputasiPelapor("user-1");
    expect(rep).toBe(0.95);
    expect(db.profileUpdates).toEqual([{ reputasi: 0.95 }]);
  });

  it("rekalkulasiReputasiSemuaPelaporKasus menduplikasi pelapor_id secara unik", async () => {
    const db = createMockSupabase({
      queues: {
        laporan: [
          { data: [{ pelapor_id: "U1" }, { pelapor_id: "U1" }, { pelapor_id: "U2" }] },
          // rekalkulasiReputasiPelapor("U1")
          { data: [] },
          // rekalkulasiReputasiPelapor("U2")
          { data: [] },
        ],
      },
    });
    mockCreateAdminClient.mockReturnValue(db.client);

    await rekalkulasiReputasiSemuaPelaporKasus("K1");

    const panggilanPelapor = db.queryCalls
      .filter((c) => c.table === "laporan" && c.op === "eq:pelapor_id")
      .map((c) => c.arg);
    expect(panggilanPelapor).toEqual(["U1", "U2"]);
  });
});
