// IMPLEMENTASI REFERENSI dari QA, hanya untuk memverifikasi test (bukan kode tim).
// Catatan: format & aturan pasti menunggu konfirmasi spesifikasi tim (lihat it.todo di tests/kode-lacak.test.ts).
import { randomInt } from "node:crypto";

export const ALFABET_KODE = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // 31 karakter, tanpa 0, 1, I, L, O
const POLA_KODE = /^OMP-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/;

const acak = (n: number) =>
  Array.from({ length: n }, () => ALFABET_KODE[randomInt(0, ALFABET_KODE.length)]).join("");

export const buatKodeLacak = (): string => `OMP-${acak(4)}-${acak(4)}`;

export const normalisasiKodeLacak = (input: string): string => {
  const bersih = input.trim().toUpperCase().replace(/[\s-]+/g, "");
  if (bersih.startsWith("OMP") && bersih.length === 11) {
    return `OMP-${bersih.slice(3, 7)}-${bersih.slice(7, 11)}`;
  }
  return input.trim().toUpperCase();
};

export const validasiKodeLacak = (kode: string): boolean => POLA_KODE.test(kode);
