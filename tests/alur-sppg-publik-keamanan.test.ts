import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const {
  mockCreateAdminClient,
  mockGetAuthenticatedActor,
  mockRequireRoles,
  mockRekalkulasiTrust,
} = vi.hoisted(() => ({
  mockCreateAdminClient: vi.fn(),
  mockGetAuthenticatedActor: vi.fn(),
  mockRequireRoles: vi.fn(),
  mockRekalkulasiTrust: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mockCreateAdminClient,
}));
vi.mock("@/lib/server/auth-guard", () => ({
  getAuthenticatedActor: mockGetAuthenticatedActor,
  requireRoles: mockRequireRoles,
}));
vi.mock("@/lib/server/kasus-service", () => ({
  rekalkulasiTrustScoreSppg: mockRekalkulasiTrust,
}));

import { POST as postTanggapan } from "@/app/api/kasus/[id]/tanggapan/route";
import { GET as getKasusDetail } from "@/app/api/kasus/[id]/route";
import { GET as getLacak } from "@/app/api/lacak/[kode]/route";
import { GET as getPeta } from "@/app/api/peta/route";
import { GET as getExportCsv } from "@/app/api/export/route";
import { GET as getUndangan } from "@/app/api/undangan/[kode]/route";

type DbResult = { data?: unknown; error?: unknown; count?: number | null };

function createMockDb(queues: Record<string, DbResult[]>) {
  const inserts: Record<string, Array<Record<string, unknown> | Array<Record<string, unknown>>>> = {};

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
      in: () => builder,
      or: () => builder,
      not: () => builder,
      is: () => builder,
      gte: () => builder,
      order: () => builder,
      limit: () => builder,
      insert: (payload: Record<string, unknown> | Array<Record<string, unknown>>) => {
        op = "insert";
        (inserts[table] ??= []).push(payload);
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
            : op === "insert"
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
      rpc: () =>
        Promise.resolve({
          data: [{ allowed: true, remaining: 29, retry_after: 3600 }],
          error: null,
        }),
      storage: {
        from: (bucket: string) => ({
          getPublicUrl: (path: string) => ({
            data: { publicUrl: `https://cdn.ompicare.test/${bucket}/${path}` },
          }),
        }),
      },
    },
    inserts,
  };
}

const makeReq = (url: string, method = "GET", body?: Record<string, unknown>) =>
  new NextRequest(url, {
    method,
    ...(body
      ? {
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });

const sppgActor = (sppgId = "SPPG-1") => ({
  ok: true as const,
  actor: {
    userId: "user-sppg-1",
    profile: { id: "user-sppg-1", peran: "sppg", sppg_id: sppgId, sekolah_id: null, reputasi: 1.0 },
  },
});

beforeEach(() => {
  vi.clearAllMocks();
  mockGetAuthenticatedActor.mockResolvedValue(null);
  mockRequireRoles.mockResolvedValue(sppgActor());
  mockRekalkulasiTrust.mockResolvedValue({ skor: 88, label: "Baik" });
});

describe("alur SPPG, publik, lacak, peta, ekspor & undangan (Hari 6–7)", () => {
  describe("POST /api/kasus/[id]/tanggapan (Hak Jawab SPPG)", () => {
    it("menolak SPPG yang bukan pemilik dapur pada kasus (403 FORBIDDEN_SPPG)", async () => {
      mockRequireRoles.mockResolvedValue(sppgActor("SPPG-LAIN"));
      const db = createMockDb({
        kasus: [{ data: { id: "K1", sppg_id: "SPPG-1", level: "sinyal" } }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await postTanggapan(
        makeReq("http://localhost/api/kasus/K1/tanggapan", "POST", {
          isi: "Kami telah memeriksa bahan makanan hari ini.",
          lampiran: [],
        }),
        { params: Promise.resolve({ id: "K1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(403);
      expect(json.error?.code).toBe("FORBIDDEN_SPPG");
    });

    it("menolak hak jawab jika kasus masih level masuk (400 INVALID_CASE_LEVEL)", async () => {
      const db = createMockDb({
        kasus: [{ data: { id: "K1", sppg_id: "SPPG-1", level: "masuk" } }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await postTanggapan(
        makeReq("http://localhost/api/kasus/K1/tanggapan", "POST", {
          isi: "Kami menanggapi laporan yang belum terverifikasi.",
          lampiran: [],
        }),
        { params: Promise.resolve({ id: "K1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.error?.code).toBe("INVALID_CASE_LEVEL");
    });

    it("menolak jika sudah mencapai batas 5 tanggapan per kasus (429 MAX_RESPONSES_REACHED)", async () => {
      const db = createMockDb({
        kasus: [{ data: { id: "K1", sppg_id: "SPPG-1", level: "waspada" } }],
        tanggapan_sppg: [{ count: 5 }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await postTanggapan(
        makeReq("http://localhost/api/kasus/K1/tanggapan", "POST", {
          isi: "Tanggapan keenam melebihi batas.",
          lampiran: [],
        }),
        { params: Promise.resolve({ id: "K1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(429);
      expect(json.error?.code).toBe("MAX_RESPONSES_REACHED");
    });

    it("menyimpan hak jawab dengan sensor PII, mencatat status_log tanpa ubah level, dan hitung ulang trust", async () => {
      const db = createMockDb({
        kasus: [{ data: { id: "K1", sppg_id: "SPPG-1", level: "waspada" } }],
        tanggapan_sppg: [
          { count: 0 },
          { data: { id: "tang-1", kasus_id: "K1", isi: "ok", lampiran: [], created_at: "2026-12-08T10:00:00Z" }, error: null },
        ],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await postTanggapan(
        makeReq("http://localhost/api/kasus/K1/tanggapan", "POST", {
          isi: "Kami telah mengecek dapur, hubungi pic@sppg.id untuk konfirmasi.",
          lampiran: ["https://cdn.ompicare.test/foto-dapur.jpg"],
        }),
        { params: Promise.resolve({ id: "K1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(201);
      expect(json.skor_kepercayaan_sppg).toBe(88);
      const inserted = db.inserts.tanggapan_sppg?.[0] as Record<string, unknown>;
      expect(inserted.isi).toContain("[email-disensor]");
      const log = db.inserts.status_log?.[0] as Record<string, unknown>;
      expect(log.aksi).toBe("hak_jawab");
      expect(log.dari).toBe("waspada");
      expect(log.ke).toBe("waspada");
      expect(mockRekalkulasiTrust).toHaveBeenCalledWith("SPPG-1");
    });
  });

  describe("GET /api/kasus/[id] (Visibilitas & Privasi)", () => {
    const baseKasus = (level: string) => ({
      id: "K1",
      sppg_id: "SPPG-1",
      level,
      skor_total: 4.5,
      jumlah_laporan: 2,
      pelapor_independen: 2,
      menunggu_admin: false,
      dibuka_at: "2026-12-08T08:00:00Z",
      terakhir_laporan_at: "2026-12-08T09:00:00Z",
      ditutup_at: null,
      hasil_akhir: null,
      ringkasan_tindak_lanjut: null,
      sppg: {
        id: "SPPG-1",
        kode: "SPPG-01",
        nama: "Dapur Sehat Tembalang",
        alamat: "Jl. Mawar 1",
        kecamatan: "Tembalang",
        lat: -7.05,
        lng: 110.43,
        slhs_status: "aktif",
        skor_kepercayaan: 85,
        is_simulasi: true,
      },
    });

    it("publik tidak bisa membuka kasus masuk (404 KASUS_NOT_PUBLIC)", async () => {
      const db = createMockDb({
        kasus: [{ data: baseKasus("masuk"), error: null }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await getKasusDetail(
        makeReq("http://localhost/api/kasus/K1"),
        { params: Promise.resolve({ id: "K1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(404);
      expect(json.error?.code).toBe("KASUS_NOT_PUBLIC");
    });

    it("publik pada level sinyal tidak melihat nama dapur dan tidak melihat identitas/hash pelapor", async () => {
      const db = createMockDb({
        kasus: [{ data: baseKasus("sinyal"), error: null }],
        tanggapan_sppg: [{ data: [] }],
        hasil_lab: [{ data: [] }],
        v_status_log_publik: [{ data: [] }],
        laporan: [{ data: [{ id: "L1", kategori: ["basi"], gejala: [], jumlah_terdampak: 2 }] }],
        laporan_bukti: [{ data: [] }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await getKasusDetail(
        makeReq("http://localhost/api/kasus/K1"),
        { params: Promise.resolve({ id: "K1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.kasus.sppg).toBeNull();
      expect(json.kasus.kecamatan).toBe("Tembalang");
      expect(json.admin_detail).toBeUndefined();
      const bodyStr = JSON.stringify(json);
      expect(bodyStr).not.toContain("Dapur Sehat Tembalang");
      expect(bodyStr).not.toContain("pelapor_id");
      expect(bodyStr).not.toContain("phone_hash");
    });

    it("SPPG tidak dapat mengakses kasus dapur lain (403) dan pada dapurnya sendiri hanya melihat agregat", async () => {
      mockGetAuthenticatedActor.mockResolvedValue(sppgActor("SPPG-LAIN").actor);
      const db1 = createMockDb({
        kasus: [{ data: baseKasus("waspada"), error: null }],
      });
      mockCreateAdminClient.mockReturnValue(db1.client);

      const resForbidden = await getKasusDetail(
        makeReq("http://localhost/api/kasus/K1"),
        { params: Promise.resolve({ id: "K1" }) }
      );
      expect(resForbidden.status).toBe(403);

      mockGetAuthenticatedActor.mockResolvedValue(sppgActor("SPPG-1").actor);
      const db2 = createMockDb({
        kasus: [{ data: baseKasus("waspada"), error: null }],
        tanggapan_sppg: [{ data: [] }],
        hasil_lab: [{ data: [] }],
        v_status_log_publik: [{ data: [] }],
        laporan: [{ data: [{ id: "L1", kategori: ["gejala"], gejala: ["mual"], jumlah_terdampak: 4 }] }],
        laporan_bukti: [{ data: [] }],
      });
      mockCreateAdminClient.mockReturnValue(db2.client);

      const resOk = await getKasusDetail(
        makeReq("http://localhost/api/kasus/K1"),
        { params: Promise.resolve({ id: "K1" }) }
      );
      const jsonOk = await resOk.json();

      expect(resOk.status).toBe(200);
      expect(jsonOk.admin_detail).toBeUndefined();
      expect(jsonOk.kasus.ringkasan_agregat.estimasi_terdampak_dilaporkan).toBe(4);
    });
  });

  describe("GET /api/lacak/[kode]", () => {
    it("kode valid pada kasus sinyal menyembunyikan nama dapur dan tidak membocorkan hash", async () => {
      const db = createMockDb({
        laporan: [
          {
            data: {
              id: "L1",
              kode_lacak: "CD-2612-0142",
              kasus_id: "K1",
              sppg_id: "SPPG-1",
              tingkat: "darurat",
              kategori: ["gejala"],
              waktu_makan: "2026-12-08T07:00:00Z",
              created_at: "2026-12-08T08:00:00Z",
              sekolah: { nama: "SDN 01", kecamatan: "Tembalang" },
            },
            error: null,
          },
        ],
        kasus: [
          {
            data: {
              id: "K1",
              level: "sinyal",
              jumlah_laporan: 2,
              dibuka_at: "2026-12-08T08:00:00Z",
              ditutup_at: null,
              hasil_akhir: null,
              ringkasan_tindak_lanjut: null,
              sppg: {
                id: "SPPG-1",
                kode: "SPPG-01",
                nama: "Dapur Rahasia",
                kecamatan: "Tembalang",
                is_simulasi: true,
              },
            },
          },
        ],
        v_status_log_publik: [{ data: [{ id: 1, aksi: "laporan_diterima", ke: "masuk" }] }],
        tanggapan_sppg: [{ data: [] }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await getLacak(makeReq("http://localhost/api/lacak/cd-2612-0142"), {
        params: Promise.resolve({ kode: "cd-2612-0142" }),
      });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.laporan.kode_lacak).toBe("CD-2612-0142");
      expect(json.kasus.sppg_id).toBeNull();
      expect(json.kasus.sppg_nama).toContain("Disembunyikan");
      expect(JSON.stringify(json)).not.toContain("Dapur Rahasia");
      expect(JSON.stringify(json)).not.toContain("pelapor_id");
    });

    it("kode tidak valid / tidak ditemukan mengembalikan 404 tanpa membocorkan data", async () => {
      const resInvalid = await getLacak(makeReq("http://localhost/api/lacak/INVALID"), {
        params: Promise.resolve({ kode: "INVALID" }),
      });
      expect(resInvalid.status).toBe(404);

      const db = createMockDb({ laporan: [{ data: null, error: null }] });
      mockCreateAdminClient.mockReturnValue(db.client);
      const resMissing = await getLacak(makeReq("http://localhost/api/lacak/CD-2612-9999"), {
        params: Promise.resolve({ kode: "CD-2612-9999" }),
      });
      expect(resMissing.status).toBe(404);
    });
  });

  describe("GET /api/peta", () => {
    it("menampilkan sinyal sebagai area kecamatan tanpa nama dapur, dan waspada dengan nama dapur", async () => {
      const db = createMockDb({
        sppg: [
          {
            data: [
              {
                id: "SPPG-1",
                kode: "S1",
                nama: "Dapur Satu",
                kecamatan: "Tembalang",
                lat: -7.05,
                lng: 110.43,
                slhs_status: "aktif",
                skor_kepercayaan: 90,
                is_simulasi: true,
              },
              {
                id: "SPPG-2",
                kode: "S2",
                nama: "Dapur Dua",
                kecamatan: "Banyumanik",
                lat: -7.06,
                lng: 110.41,
                slhs_status: "aktif",
                skor_kepercayaan: 75,
                is_simulasi: true,
              },
            ],
            error: null,
          },
        ],
        sekolah: [{ data: [{ id: "SEK-1", kecamatan: "Tembalang", lat: -7.05, lng: 110.43, sppg_id: "SPPG-1" }] }],
        kasus: [
          {
            data: [
              { id: "K-SIN", sppg_id: "SPPG-1", level: "sinyal", jumlah_laporan: 2, dibuka_at: "2026-12-08T08:00:00Z" },
              { id: "K-WAS", sppg_id: "SPPG-2", level: "waspada", jumlah_laporan: 4, dibuka_at: "2026-12-08T09:00:00Z" },
            ],
            error: null,
          },
        ],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await getPeta(makeReq("http://localhost/api/peta"));
      const json = await res.json();

      expect(res.status).toBe(200);
      const sinyalMarker = json.markers.find((m: Record<string, unknown>) => m.level === "sinyal");
      const waspadaMarker = json.markers.find((m: Record<string, unknown>) => m.level === "waspada");
      expect(sinyalMarker).toMatchObject({
        jenis_marker: "area_kecamatan",
        sppg_id: null,
        sppg_nama: null,
      });
      expect(waspadaMarker).toMatchObject({
        jenis_marker: "dapur_sppg",
        sppg_nama: "Dapur Dua",
      });
    });
  });

  describe("GET /api/export (CSV Terbuka)", () => {
    it("menghasilkan CSV tanpa PII/hash, menyembunyikan dapur sinyal, dan mencegah CSV injection", async () => {
      const db = createMockDb({
        v_kasus_publik: [
          {
            data: [
              {
                id: "K-SIN",
                level: "sinyal",
                kecamatan: "Tembalang",
                sppg_kode: null,
                sppg_nama: null,
                jumlah_laporan: 2,
                jumlah_sekolah_terdampak: 2,
                jumlah_tanggapan: 0,
                dibuka_at: "2026-12-08T08:00:00Z",
                ditutup_at: null,
                hasil_akhir: null,
                is_simulasi: true,
              },
              {
                id: "K-WAS",
                level: "waspada",
                kecamatan: "=CMD()",
                sppg_kode: "SPPG-2",
                sppg_nama: "Dapur Dua",
                jumlah_laporan: 3,
                jumlah_sekolah_terdampak: 1,
                jumlah_tanggapan: 1,
                dibuka_at: "2026-12-08T09:00:00Z",
                ditutup_at: null,
                hasil_akhir: null,
                is_simulasi: true,
              },
            ],
            error: null,
          },
        ],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await getExportCsv(makeReq("http://localhost/api/export"));
      const csv = await res.text();

      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("text/csv");
      expect(res.headers.get("content-disposition")).toContain("attachment");
      expect(csv).not.toContain("pelapor_id");
      expect(csv).not.toContain("phone_hash");
      expect(csv).not.toContain("device_hash");
      expect(csv).not.toContain("ip_hash");
      expect(csv).toContain("Disembunyikan hingga terverifikasi");
      expect(csv).toContain("'=CMD()");
      expect(csv).toContain("DATA_SIMULASI_OMPICARE");
    });
  });

  describe("GET /api/undangan/[kode]", () => {
    it("menerima kode undangan valid dan menghitung sisa kuota", async () => {
      const db = createMockDb({
        undangan: [
          {
            data: {
              kode: "GURU-SDN01",
              peran: "guru",
              kelas: null,
              maks_pakai: 5,
              dipakai: 2,
              berlaku_sampai: new Date(Date.now() + 2 * 24 * 3600_000).toISOString(),
              dicabut: false,
              sekolah: { id: "S1", nama: "SDN 01", jenjang: "SD", kecamatan: "Tembalang" },
            },
          },
        ],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await getUndangan(makeReq("http://localhost/api/undangan/guru-sdn01"), {
        params: Promise.resolve({ kode: "guru-sdn01" }),
      });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.valid).toBe(true);
      expect(json.undangan.sisa_kuota).toBe(3);
    });

    it.each([
      [
        "dicabut",
        { dicabut: true, dipakai: 0, maks_pakai: 5, berlaku_sampai: new Date(Date.now() + 3600_000).toISOString() },
        "INVITE_REVOKED",
      ],
      [
        "kedaluwarsa",
        { dicabut: false, dipakai: 0, maks_pakai: 5, berlaku_sampai: new Date(Date.now() - 3600_000).toISOString() },
        "INVITE_EXPIRED",
      ],
      [
        "kuota habis",
        { dicabut: false, dipakai: 5, maks_pakai: 5, berlaku_sampai: new Date(Date.now() + 3600_000).toISOString() },
        "INVITE_MAXED_OUT",
      ],
    ])("menolak kode undangan %s (410)", async (_label, override, expectedCode) => {
      const db = createMockDb({
        undangan: [{ data: { kode: "KODE-X", peran: "siswa", kelas: "5A", sekolah: null, ...override } }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await getUndangan(makeReq("http://localhost/api/undangan/KODE-X"), {
        params: Promise.resolve({ kode: "KODE-X" }),
      });
      const json = await res.json();

      expect(res.status).toBe(410);
      expect(json.error?.code).toBe(expectedCode);
    });
  });
});
