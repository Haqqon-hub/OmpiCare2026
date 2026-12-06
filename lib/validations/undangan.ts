import { z } from "zod";

export const buatUndanganSchema = z
  .object({
    sekolah_id: z.string().uuid().optional(),
    peran: z.enum(["guru", "siswa"]),
    kelas: z.string().trim().max(20).nullable().optional(),
    maks_pakai: z.number().int().min(1).max(40).optional(),
    hari_berlaku: z.number().int().min(1).max(14).default(7),
  })
  .superRefine((val, ctx) => {
    if (val.peran === "siswa" && (!val.kelas || val.kelas.trim().length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["kelas"],
        message: "Kode undangan siswa wajib mencantumkan kelas (contoh: 5A).",
      });
    }
  });

export const klaimUndanganSchema = z.object({
  kode: z
    .string()
    .trim()
    .min(4, "Kode undangan tidak valid")
    .max(32)
    .transform((s) => s.toUpperCase()),
  email: z.string().email("Format email tidak valid"),
  password: z.string().min(8, "Kata sandi minimal 8 karakter").max(100),
  nama_tampil: z.string().trim().max(80).nullable().optional(),
});

export const cabutUndanganSchema = z.object({
  dicabut: z.boolean().default(true),
});
