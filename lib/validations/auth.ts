import { z } from "zod";

export const loginEmailSchema = z.object({
  email: z.string().trim().email("Format email tidak valid"),
  password: z.string().min(6, "Kata sandi minimal 6 karakter"),
});

export const requestOtpSimulasiSchema = z.object({
  nomor_hp: z
    .string()
    .trim()
    .regex(
      /^(\+62|62|0)8[1-9][0-9]{6,11}$/,
      "Masukkan nomor HP Indonesia yang valid (contoh: 081234567890)"
    ),
});

export const verifikasiOtpSimulasiSchema = z.object({
  nomor_hp: z
    .string()
    .trim()
    .regex(
      /^(\+62|62|0)8[1-9][0-9]{6,11}$/,
      "Masukkan nomor HP Indonesia yang valid"
    ),
  kode_otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Kode OTP harus terdiri dari 6 angka"),
});

export const requestUploadUrlSchema = z.object({
  bucket: z.enum(["bukti-private", "tanggapan-sppg"]).default("bukti-private"),
  jenis: z.enum(["foto", "medis", "lampiran"]).default("foto"),
  mime_type: z.enum([
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
  ]),
  ukuran_bytes: z
    .number()
    .int()
    .positive()
    .max(2 * 1024 * 1024, "Ukuran file maksimal 2 MB (kompres foto ≤ 300 KB)"),
  ekstensi: z.enum(["jpg", "jpeg", "png", "webp", "pdf"]),
});
