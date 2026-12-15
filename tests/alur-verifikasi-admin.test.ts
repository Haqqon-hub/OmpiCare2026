import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const {
  mockCreateAdminClient,
  mockRequireRoles,
  mockKirimPeringatan,
  mockRekalkulasiTrust,
  mockRekalkulasiReputasiKasus,
} = vi.hoisted(() => ({
  mockCreateAdminClient: vi.fn(),
  mockRequireRoles: vi.fn(),
  mockKirimPeringatan: vi.fn(),
  mockRekalkulasiTrust: vi.fn(),
  mockRekalkulasiReputasiKasus: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mockCreateAdminClient,
}));
vi.mock("@/lib/server/auth-guard", () => ({
  requireRoles: mockRequireRoles,
}));
vi.mock("@/lib/server/kasus-service", () => ({
  kirimPeringatanAntarSekolah: mockKirimPeringatan,
  rekalkulasiTrustScoreSppg: mockRekalkulasiTrust,
  rekalkulasiReputasiSemuaPelaporKasus: mockRekalkulasiReputasiKasus,
}));

import { POST as postKonfirmasi } from "@/app/api/kasus/[id]/konfirmasi/route";
import { PATCH as patchStatus } from "@/app/api/kasus/[id]/status/route";
import { POST as postSetujui } from "@/app/api/persetujuan/[id]/setujui/route";
import { POST as postLab } from "@/app/api/kasus/[id]/lab/route";
import { PATCH as patchModerasiBukti } from "@/app/api/bukti/[id]/moderasi/route";
import { POST as postBukaIdentitas } from "@/app/api/laporan/[id]/buka-identitas/route";
import { GET as getAudit } from "@/app/api/audit/route";

type DbResult = { data?: unknown; error?: unknown; count?: number | null };

interface MockStorageOptions {
  downloadBytes?: Buffer;
}

function createMockDb(
  queues: Record<string, DbResult[]>,
  storageOpts: MockStorageOptions = {}
) {
  const inserts: Record<string, Array<Record<string, unknown> | Array<Record<string, unknown>>>> = {};
  const updates: Record<string, Array<Record<string, unknown>>> = {};
  const uploads: Array<{ bucket: string; path: string; body: Buffer }> = [];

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

  const client = {
    from: (table: string) => makeBuilder(table),
    storage: {
      from: (bucket: string) => ({
        download: async () => {
          const src = storageOpts.downloadBytes ?? Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
          return {
            data: {
              arrayBuffer: async () => Uint8Array.from(src).buffer,
            },
            error: null,
          };
        },
        upload: async (path: string, body: Buffer) => {
          uploads.push({ bucket, path, body });
          return { error: null };
        },
        getPublicUrl: (path: string) => ({
          data: { publicUrl: `https://cdn.ompicare.test/${bucket}/${path}` },
        }),
      }),
    },
    auth: {
      admin: {
        getUserById: async () => ({
          data: { user: { email: "pelapor@demo.ompicare.id" } },
        }),
      },
    },
  };

  return { client, inserts, updates, uploads };
}

const makeReq = (
  url: string,
  method: string,
  body?: Record<string, unknown>
) =>
  new NextRequest(url, {
    method,
    ...(body
      ? {
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });

const actorOf = (
  peran: "admin" | "puskesmas" | "sekolah" | "guru",
  userId = "admin-1",
  sekolah_id: string | null = null
) => ({
  ok: true as const,
  actor: {
    userId,
    email: `${userId}@demo.ompicare.id`,
    profile: {
      id: userId,
      peran,
      sekolah_id,
      sppg_id: null,
      reputasi: 1.0,
    },
  },
});

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireRoles.mockResolvedValue(actorOf("admin", "admin-1"));
  mockKirimPeringatan.mockResolvedValue(2);
  mockRekalkulasiTrust.mockResolvedValue({ skor: 80, label: "Baik" });
  mockRekalkulasiReputasiKasus.mockResolvedValue(undefined);
});

describe("alur verifikasi admin, moderasi, lab & audit (Hari 6–7)", () => {
  describe("POST /api/kasus/[id]/konfirmasi", () => {
    it("menolak sekolah yang tidak dilayani SPPG kasus (403 FORBIDDEN_SPPG)", async () => {
      mockRequireRoles.mockResolvedValue(actorOf("sekolah", "sek-1", "sekolah-A"));
      const db = createMockDb({
        kasus: [{ data: { id: "K1", sppg_id: "SPPG-1", level: "sinyal" } }],
        sekolah: [{ data: { id: "sekolah-A", sppg_id: "SPPG-2", terverifikasi: true } }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await postKonfirmasi(
        makeReq("http://localhost/api/kasus/K1/konfirmasi", "POST", { catatan: "Cek" }),
        { params: Promise.resolve({ id: "K1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(403);
      expect(json.error?.code).toBe("FORBIDDEN_SPPG");
    });

    it("mencatat konfirmasi sekolah terkait, menandai menunggu_admin, dan menulis status_log", async () => {
      mockRequireRoles.mockResolvedValue(actorOf("sekolah", "sek-1", "sekolah-A"));
      const db = createMockDb({
        kasus: [{ data: { id: "K1", sppg_id: "SPPG-1", level: "sinyal" } }],
        sekolah: [{ data: { id: "sekolah-A", sppg_id: "SPPG-1", terverifikasi: true } }],
        konfirmasi: [{ data: { id: "konf-1", kasus_id: "K1", peran: "sekolah" }, error: null }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await postKonfirmasi(
        makeReq("http://localhost/api/kasus/K1/konfirmasi", "POST", {
          catatan: "Menu siang bau asam.",
        }),
        { params: Promise.resolve({ id: "K1" }) }
      );

      expect(res.status).toBe(201);
      expect(db.updates.kasus?.[0]).toEqual({ menunggu_admin: true });
      expect((db.inserts.status_log?.[0] as Record<string, unknown>).aksi).toBe("konfirmasi");
    });

    it("menolak konfirmasi ganda dari aktor yang sama (409 ALREADY_CONFIRMED)", async () => {
      mockRequireRoles.mockResolvedValue(actorOf("puskesmas", "pusk-1"));
      const db = createMockDb({
        kasus: [{ data: { id: "K1", sppg_id: "SPPG-1", level: "sinyal" } }],
        konfirmasi: [{ data: null, error: { code: "23505", message: "duplicate" } }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await postKonfirmasi(
        makeReq("http://localhost/api/kasus/K1/konfirmasi", "POST", {}),
        { params: Promise.resolve({ id: "K1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(409);
      expect(json.error?.code).toBe("ALREADY_CONFIRMED");
    });
  });

  describe("PATCH /api/kasus/[id]/status & persetujuan 2 admin", () => {
    it("menolak naik ke waspada tanpa konfirmasi (400 CONFIRMATION_REQUIRED)", async () => {
      const db = createMockDb({
        kasus: [{ data: { id: "K1", sppg_id: "SPPG-1", level: "sinyal" } }],
        konfirmasi: [{ count: 0 }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await patchStatus(
        makeReq("http://localhost/api/kasus/K1/status", "PATCH", {
          ke: "waspada",
          alasan: "Menaikkan level setelah cek awal",
        }),
        { params: Promise.resolve({ id: "K1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.error?.code).toBe("CONFIRMATION_REQUIRED");
    });

    it("menolak naik ke terkonfirmasi tanpa hasil lab positif (400 LAB_POSITIVE_REQUIRED)", async () => {
      const db = createMockDb({
        kasus: [{ data: { id: "K1", sppg_id: "SPPG-1", level: "waspada" } }],
        hasil_lab: [{ count: 0 }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await patchStatus(
        makeReq("http://localhost/api/kasus/K1/status", "PATCH", {
          ke: "terkonfirmasi",
          alasan: "Mencoba konfirmasi tanpa lab positif",
        }),
        { params: Promise.resolve({ id: "K1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.error?.code).toBe("LAB_POSITIVE_REQUIRED");
    });

    it("menolak kasus waspada menahan eksekusi dan membuat persetujuan ganda 1/2 (202)", async () => {
      const db = createMockDb({
        kasus: [{ data: { id: "K1", sppg_id: "SPPG-1", level: "waspada" } }],
        persetujuan: [
          { data: null }, // belum ada pending
          { data: { id: "pers-1", status: "pending", diajukan_oleh: "admin-1" }, error: null },
        ],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await patchStatus(
        makeReq("http://localhost/api/kasus/K1/status", "PATCH", {
          ke: "ditolak",
          kategori_penolakan: "tidak_cukup_bukti",
          alasan: "Bukti tambahan belum memadai",
        }),
        { params: Promise.resolve({ id: "K1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(202);
      expect(json.menunggu_persetujuan_kedua).toBe(true);
      expect(db.updates.kasus).toBeUndefined();
      expect((db.inserts.status_log?.[0] as Record<string, unknown>).aksi).toBe(
        "pengajuan_persetujuan_ganda"
      );
    });

    it("menutup kasus terkonfirmasi menahan eksekusi hingga persetujuan admin kedua (202)", async () => {
      const db = createMockDb({
        kasus: [{ data: { id: "K1", sppg_id: "SPPG-1", level: "terkonfirmasi" } }],
        persetujuan: [
          { data: null },
          { data: { id: "pers-2", status: "pending", diajukan_oleh: "admin-1" }, error: null },
        ],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await patchStatus(
        makeReq("http://localhost/api/kasus/K1/status", "PATCH", {
          ke: "selesai",
          hasil_akhir: "perbaikan_selesai",
          alasan: "Sterilisasi dapur telah diverifikasi",
        }),
        { params: Promise.resolve({ id: "K1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(202);
      expect(json.menunggu_persetujuan_kedua).toBe(true);
      expect(db.updates.kasus).toBeUndefined();
    });

    it("menolak kasus sinyal cukup 1 admin dan memanggil rekalkulasi trust & reputasi (200)", async () => {
      const db = createMockDb({
        kasus: [{ data: { id: "K1", sppg_id: "SPPG-1", level: "sinyal" } }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await patchStatus(
        makeReq("http://localhost/api/kasus/K1/status", "PATCH", {
          ke: "ditolak",
          kategori_penolakan: "tidak_cukup_bukti",
          alasan: "Tidak ada gejala klinis terkonfirmasi",
        }),
        { params: Promise.resolve({ id: "K1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.menunggu_persetujuan_kedua).toBe(false);
      expect(db.updates.kasus?.[0]).toMatchObject({ level: "ditolak" });
      expect(mockRekalkulasiTrust).toHaveBeenCalledWith("SPPG-1");
      expect(mockRekalkulasiReputasiKasus).toHaveBeenCalledWith("K1");
    });

    it("admin yang sama tidak boleh menyetujui persetujuan gandanya sendiri (403 SAME_ADMIN_FORBIDDEN)", async () => {
      mockRequireRoles.mockResolvedValue(actorOf("admin", "admin-1"));
      const db = createMockDb({
        persetujuan: [
          {
            data: {
              id: "pers-1",
              kasus_id: "K1",
              aksi: "ditolak",
              hasil_akhir: "tidak_cukup_bukti",
              alasan: "Bukti tidak cukup",
              diajukan_oleh: "admin-1",
              status: "pending",
            },
          },
        ],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await postSetujui(
        makeReq("http://localhost/api/persetujuan/pers-1/setujui", "POST"),
        { params: Promise.resolve({ id: "pers-1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(403);
      expect(json.error?.code).toBe("SAME_ADMIN_FORBIDDEN");
    });

    it("admin kedua yang berbeda mengeksekusi perubahan status dan mencatat log 2/2", async () => {
      mockRequireRoles.mockResolvedValue(actorOf("admin", "admin-2"));
      const db = createMockDb({
        persetujuan: [
          {
            data: {
              id: "pers-1",
              kasus_id: "K1",
              aksi: "selesai",
              hasil_akhir: "perbaikan_selesai",
              alasan: "SOP dapur telah diperbaiki",
              diajukan_oleh: "admin-1",
              status: "pending",
            },
          },
        ],
        kasus: [{ data: { id: "K1", sppg_id: "SPPG-1", level: "terkonfirmasi" } }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await postSetujui(
        makeReq("http://localhost/api/persetujuan/pers-1/setujui", "POST"),
        { params: Promise.resolve({ id: "pers-1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.level_baru).toBe("selesai");
      expect(db.updates.persetujuan?.[0]).toEqual({
        disetujui_oleh: "admin-2",
        status: "disetujui",
      });
      expect(db.updates.kasus?.[0]).toMatchObject({
        level: "selesai",
        hasil_akhir: "perbaikan_selesai",
      });
      expect((db.inserts.status_log?.[0] as Record<string, unknown>).aksi).toBe(
        "persetujuan_ganda_selesai"
      );
      expect(mockRekalkulasiTrust).toHaveBeenCalledWith("SPPG-1");
      expect(mockRekalkulasiReputasiKasus).toHaveBeenCalledWith("K1");
    });
  });

  describe("POST /api/kasus/[id]/lab (simulasi)", () => {
    it("hasil lab positif menaikkan level ke terkonfirmasi dan memberi label [Data Simulasi]", async () => {
      mockRequireRoles.mockResolvedValue(actorOf("puskesmas", "pusk-1"));
      const db = createMockDb({
        kasus: [{ data: { id: "K1", sppg_id: "SPPG-1", level: "waspada" } }],
        hasil_lab: [{ data: { id: "lab-1", positif: true, is_simulasi: true }, error: null }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await postLab(
        makeReq("http://localhost/api/kasus/K1/lab", "POST", {
          positif: true,
          ringkasan: "Sampel positif bakteri patogen.",
        }),
        { params: Promise.resolve({ id: "K1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(201);
      expect(json.level_baru).toBe("terkonfirmasi");
      expect(json.hasil_akhir).toBe("terbukti");
      expect((db.inserts.hasil_lab?.[0] as Record<string, unknown>).ringkasan).toContain(
        "[Data Simulasi]"
      );
      expect(db.updates.kasus?.[0]).toMatchObject({
        level: "terkonfirmasi",
        hasil_akhir: "terbukti",
      });
    });

    it("hasil lab negatif menutup kasus sebagai selesai tidak_terbukti", async () => {
      const db = createMockDb({
        kasus: [{ data: { id: "K1", sppg_id: "SPPG-1", level: "waspada" } }],
        hasil_lab: [{ data: { id: "lab-2", positif: false, is_simulasi: true }, error: null }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await postLab(
        makeReq("http://localhost/api/kasus/K1/lab", "POST", {
          positif: false,
          ringkasan: "Sampel makanan memenuhi standar baku mutu.",
        }),
        { params: Promise.resolve({ id: "K1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(201);
      expect(json.level_baru).toBe("selesai");
      expect(json.hasil_akhir).toBe("tidak_terbukti");
    });
  });

  describe("PATCH /api/bukti/[id]/moderasi", () => {
    it("menghapus segmen EXIF APP1 pada foto yang disetujui sebelum unggah ke bukti-public", async () => {
      // JPEG dengan APP1 (FF E1 len=0x0006 + 4 byte "EXIF") sebelum EOI (FF D9)
      const jpegDenganExif = Buffer.from([
        0xff, 0xd8, 0xff, 0xe1, 0x00, 0x06, 0x45, 0x58, 0x49, 0x46, 0xff, 0xd9,
      ]);
      const db = createMockDb(
        {
          laporan_bukti: [
            {
              data: {
                id: "b-foto-1",
                laporan_id: "lap-1",
                jenis: "foto",
                path_private: "2026-12-08/foto-1.jpg",
                moderasi: "pending",
              },
            },
          ],
          laporan: [{ data: { id: "lap-1", kasus_id: "K1" } }],
        },
        { downloadBytes: jpegDenganExif }
      );
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await patchModerasiBukti(
        makeReq("http://localhost/api/bukti/b-foto-1/moderasi", "PATCH", {
          moderasi: "disetujui",
          catatan_moderasi: "Tidak ada wajah siswa",
        }),
        { params: Promise.resolve({ id: "b-foto-1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.path_public).toBe("moderated/b-foto-1.jpg");
      expect(db.uploads).toHaveLength(1);
      // APP1 (FF E1 ... EXIF) harus terhapus -> tersisa SOI + EOI (FF D8 FF D9)
      expect(Array.from(db.uploads[0].body)).toEqual([0xff, 0xd8, 0xff, 0xd9]);
      expect((db.inserts.status_log?.[0] as Record<string, unknown>).aksi).toBe(
        "moderasi_bukti_disetujui"
      );
    });

    it("bukti medis yang disetujui tetap privat (tidak diunggah ke bukti-public)", async () => {
      const db = createMockDb({
        laporan_bukti: [
          {
            data: {
              id: "b-medis-1",
              laporan_id: "lap-1",
              jenis: "medis",
              path_private: "2026-12-08/medis-1.pdf",
              moderasi: "pending",
            },
          },
        ],
        laporan: [{ data: { id: "lap-1", kasus_id: "K1" } }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await patchModerasiBukti(
        makeReq("http://localhost/api/bukti/b-medis-1/moderasi", "PATCH", {
          moderasi: "disetujui",
        }),
        { params: Promise.resolve({ id: "b-medis-1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.path_public).toBeNull();
      expect(db.uploads).toHaveLength(0);
    });

    it("menolak bukti mengubah status ke ditolak dan tidak mempublikasikan foto", async () => {
      const db = createMockDb({
        laporan_bukti: [
          {
            data: {
              id: "b-foto-2",
              laporan_id: "lap-1",
              jenis: "foto",
              path_private: "2026-12-08/foto-2.jpg",
              moderasi: "pending",
            },
          },
        ],
        laporan: [{ data: { id: "lap-1", kasus_id: "K1" } }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await patchModerasiBukti(
        makeReq("http://localhost/api/bukti/b-foto-2/moderasi", "PATCH", {
          moderasi: "ditolak",
          catatan_moderasi: "Terlihat wajah siswa",
        }),
        { params: Promise.resolve({ id: "b-foto-2" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.moderasi).toBe("ditolak");
      expect(json.path_public).toBeNull();
      expect(db.uploads).toHaveLength(0);
      expect((db.inserts.status_log?.[0] as Record<string, unknown>).aksi).toBe(
        "moderasi_bukti_ditolak"
      );
    });
  });

  describe("POST /api/laporan/[id]/buka-identitas & GET /api/audit", () => {
    it("menolak alasan pembukaan identitas < 10 karakter (400 VALIDATION_ERROR)", async () => {
      const res = await postBukaIdentitas(
        makeReq("http://localhost/api/laporan/lap-1/buka-identitas", "POST", {
          alasan: "singkat",
        }),
        { params: Promise.resolve({ id: "lap-1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.error?.code).toBe("VALIDATION_ERROR");
    });

    it("membatalkan akses bila pencatatan audit log gagal (500 AUDIT_LOG_FAILED)", async () => {
      const db = createMockDb({
        laporan: [
          {
            data: {
              id: "lap-1",
              kode_lacak: "CD-2612-0142",
              kasus_id: "K1",
              pelapor_id: "U1",
              pelapor: { peran: "publik", nama_tampil: "Ibu Rina", phone_mask: "08••••••21", kelas: null },
            },
          },
        ],
        status_log: [{ data: null, error: { message: "insert denied" } }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await postBukaIdentitas(
        makeReq("http://localhost/api/laporan/lap-1/buka-identitas", "POST", {
          alasan: "Investigasi darurat dengan Puskesmas setempat",
        }),
        { params: Promise.resolve({ id: "lap-1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(500);
      expect(json.error?.code).toBe("AUDIT_LOG_FAILED");
    });

    it("mencatat audit log sebelum mengembalikan identitas terbatas", async () => {
      const db = createMockDb({
        laporan: [
          {
            data: {
              id: "lap-1",
              kode_lacak: "CD-2612-0142",
              kasus_id: "K1",
              pelapor_id: "U1",
              pelapor: { peran: "publik", nama_tampil: "Ibu Rina", phone_mask: "08••••••21", kelas: null },
            },
          },
        ],
        status_log: [{ data: null, error: null }],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await postBukaIdentitas(
        makeReq("http://localhost/api/laporan/lap-1/buka-identitas", "POST", {
          alasan: "Investigasi darurat dengan Puskesmas setempat",
        }),
        { params: Promise.resolve({ id: "lap-1" }) }
      );
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.tercatat_di_audit_log).toBe(true);
      expect(json.identitas_terbatas.phone_mask).toBe("08••••••21");
      expect((db.inserts.status_log?.[0] as Record<string, unknown>).aksi).toBe(
        "buka_identitas"
      );
    });

    it("GET /api/audit mengembalikan catatan append-only untuk admin", async () => {
      const db = createMockDb({
        status_log: [
          {
            data: [
              { id: 1, aksi: "laporan_diterima", dari: null, ke: "masuk", created_at: "2026-12-08T10:00:00Z" },
            ],
            error: null,
          },
        ],
      });
      mockCreateAdminClient.mockReturnValue(db.client);

      const res = await getAudit(makeReq("http://localhost/api/audit?limit=50", "GET"));
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.append_only).toBe(true);
      expect(json.data).toHaveLength(1);
    });
  });
});
