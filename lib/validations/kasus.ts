import { z } from "zod";

export const levelKasusSchema = z.enum([
  "masuk",
  "sinyal",
  "waspada",
  "terkonfirmasi",
  "selesai",
  "ditolak",
]);

export const konfirmasiKasusSchema = z.object({
  catatan: z
    .string()
    .trim()
    .max(1000, "Catatan konfirmasi maksimal 1000 karakter")
    .nullable()
    .optional(),
});

export const tanggapanSppgSchema = z.object({
  isi: z
    .string()
    .trim()
    .min(10, "Isi hak jawab minimal 10 karakter")
    .max(2000, "Isi hak jawab maksimal 2000 karakter"),
  lampiran: z
    .array(z.string().min(3).max(400))
    .max(5, "Maksimal 5 lampiran bukti")
    .default([]),
});

export const ubahStatusKasusSchema = z
  .object({
    ke: levelKasusSchema,
    alasan: z
      .string()
      .trim()
      .min(5, "Alasan perubahan status minimal 5 karakter")
      .max(1000, "Alasan maksimal 1000 karakter"),
    hasil_akhir: z
      .enum(["terbukti", "tidak_terbukti", "perbaikan_selesai"])
      .nullable()
      .optional(),
    kategori_penolakan: z
      .enum(["terindikasi_palsu", "tidak_cukup_bukti"])
      .nullable()
      .optional(),
    ringkasan_tindak_lanjut: z
      .string()
      .trim()
      .max(1000)
      .nullable()
      .optional(),
  })
  .superRefine((val, ctx) => {
    if (val.ke === "ditolak" && !val.kategori_penolakan) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["kategori_penolakan"],
        message:
          "Penolakan kasus wajib memilih kategori penolakan ('tidak_cukup_bukti' atau 'terindikasi_palsu').",
      });
    }
  });

export const inputHasilLabSchema = z.object({
  positif: z.boolean(),
  ringkasan: z
    .string()
    .trim()
    .min(5, "Ringkasan hasil laboratorium minimal 5 karakter")
    .max(1000, "Ringkasan maksimal 1000 karakter"),
  dokumen_path: z.string().max(400).nullable().optional(),
});

export const moderasiBuktiSchema = z.object({
  moderasi: z.enum(["disetujui", "ditolak"]),
  catatan_moderasi: z.string().trim().max(500).nullable().optional(),
});

export const moderasiTanggapanSchema = z.object({
  disembunyikan: z.boolean(),
  alasan: z
    .string()
    .trim()
    .min(5, "Alasan moderasi tanggapan minimal 5 karakter")
    .max(500),
});

export const bukaIdentitasSchema = z.object({
  alasan: z
    .string()
    .trim()
    .min(10, "Alasan pembukaan identitas wajib diisi minimal 10 karakter")
    .max(500),
});
