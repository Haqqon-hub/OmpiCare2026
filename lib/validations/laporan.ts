import { z } from "zod";

export const tingkatLaporanSchema = z.enum([
  "darurat",
  "kualitas",
  "apresiasi",
]);

export const kategoriLaporanSchema = z.enum([
  "gejala",
  "basi",
  "benda_asing",
  "kotor",
  "porsi_kurang",
  "menu_enak",
  "dapur_bersih",
]);

export const BUKTI_PATH_PRIVATE_REGEX =
  /^[0-9a-f-]{36}\/\d{4}-\d{2}-\d{2}\/(foto|medis)-[0-9a-f-]{36}\.(jpe?g|png|webp|pdf)$/;

export const buktiInputSchema = z
  .object({
    jenis: z.enum(["foto", "medis"]),
    path_private: z
      .string()
      .min(3, "Path file bukti tidak valid")
      .max(300)
      .regex(
        BUKTI_PATH_PRIVATE_REGEX,
        "Path file bukti tidak valid atau mengandung karakter terlarang"
      ),
  })
  .superRefine((val, ctx) => {
    const match = BUKTI_PATH_PRIVATE_REGEX.exec(val.path_private);
    if (!match) return;
    const [, prefixJenis, ext] = match;
    if (prefixJenis !== val.jenis) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["path_private"],
        message: "Jenis bukti tidak cocok dengan nama file yang diunggah.",
      });
    }
    if (val.jenis === "foto" && ext === "pdf") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["path_private"],
        message: "Bukti foto makanan tidak boleh berformat PDF.",
      });
    }
  });

export const kirimLaporanSchema = z
  .object({
    sekolah_id: z.string().uuid("Pilih sekolah yang valid"),
    tingkat: tingkatLaporanSchema,
    kategori: z
      .array(kategoriLaporanSchema)
      .min(1, "Pilih minimal satu kategori kejadian")
      .max(5),
    gejala: z.array(z.string().trim().min(1).max(50)).max(10).default([]),
    jumlah_terdampak: z
      .number()
      .int()
      .min(0, "Jumlah terdampak minimal 0")
      .max(2000, "Jumlah terdampak maksimal 2000")
      .nullable()
      .optional(),
    waktu_makan: z.string().datetime({
      offset: true,
      message: "Format waktu makan harus berupa ISO datetime yang valid",
    }),
    catatan: z
      .string()
      .max(500, "Catatan maksimal 500 karakter")
      .nullable()
      .optional(),
    bukti: z.array(buktiInputSchema).max(4, "Maksimal 4 file bukti").default([]),
    lat_pelapor: z.number().min(-90).max(90).nullable().optional(),
    lng_pelapor: z.number().min(-180).max(180).nullable().optional(),
    device_hash: z.string().max(200).nullable().optional(),
    turnstile_token: z.string().max(2048).nullable().optional(),
    persetujuan_pdp: z.literal(true, {
      errorMap: () => ({
        message:
          "Kamu wajib menyetujui pemrosesan data sesuai Kebijakan Privasi (UU PDP).",
      }),
    }),
  })
  .superRefine((val, ctx) => {
    const waktuMakanMs = new Date(val.waktu_makan).getTime();
    const nowMs = Date.now();
    const batas48JamLalu = nowMs - 48 * 3600_000;
    const batasMasaDepan = nowMs + 15 * 60_000;

    if (Number.isNaN(waktuMakanMs)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["waktu_makan"],
        message: "Waktu makan tidak valid.",
      });
    } else if (waktuMakanMs <= batas48JamLalu) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["waktu_makan"],
        message: "Waktu kejadian maksimal 48 jam sebelum laporan dikirim.",
      });
    } else if (waktuMakanMs > batasMasaDepan) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["waktu_makan"],
        message: "Waktu makan tidak boleh di masa depan.",
      });
    }

    if (val.tingkat === "darurat") {
      if (!val.kategori.includes("gejala") && val.gejala.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["gejala"],
          message:
            "Laporan darurat wajib menyertakan kategori gejala atau daftar gejala yang dialami.",
        });
      }
    }

    if (val.tingkat === "apresiasi") {
      const kategoriApresiasi = ["menu_enak", "dapur_bersih"];
      const validApresiasi = val.kategori.every((k) =>
        kategoriApresiasi.includes(k)
      );
      if (!validApresiasi) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["kategori"],
          message:
            "Laporan apresiasi hanya boleh memakai kategori apresiasi (menu_enak / dapur_bersih).",
        });
      }
    }

    const seenPaths = new Set<string>();
    for (const b of val.bukti) {
      if (seenPaths.has(b.path_private)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["bukti"],
          message: "Terdapat path file bukti yang duplikat dalam satu laporan.",
        });
        break;
      }
      seenPaths.add(b.path_private);
    }
  });

export type KirimLaporanInput = z.infer<typeof kirimLaporanSchema>;
