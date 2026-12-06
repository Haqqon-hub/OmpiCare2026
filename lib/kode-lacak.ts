// Generator, normalisasi, dan validasi kode lacak laporan.
// Format resmi (README.md, app/api/lacak/[kode]/route.ts, lib/server/domain-rules.ts):
//   CD-YYMM-XXXX (contoh: CD-2612-0142)
// Menggunakan Web Crypto (crypto.getRandomValues) agar tidak memakai Math.random().

const POLA_KODE_LACAK = /^CD-\d{2}(?:0[1-9]|1[0-2])-[A-Z0-9]{4}$/;
const BATAS_ADIL_10000 = 65536 - (65536 % 10000); // 60000, hindari modulo bias

function angka4DigitAcak(): string {
  const buf = new Uint16Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < BATAS_ADIL_10000) {
      return String(buf[0] % 10000).padStart(4, "0");
    }
  }
}

export function buatKodeLacak(now: Date = new Date()): string {
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  return `CD-${yy}${mm}-${angka4DigitAcak()}`;
}

export async function buatKodeLacakUnik(
  sudahAda: (kode: string) => boolean | Promise<boolean>,
  opsi: { now?: Date; maksPercobaan?: number; generator?: (now?: Date) => string } = {}
): Promise<string> {
  const maks = opsi.maksPercobaan ?? 10;
  const gen = opsi.generator ?? buatKodeLacak;

  for (let i = 0; i < maks; i++) {
    const kandidat = gen(opsi.now);
    if (!(await sudahAda(kandidat))) {
      return kandidat;
    }
  }

  throw new Error(`Gagal membuat kode lacak unik setelah ${maks} percobaan.`);
}

export function normalisasiKodeLacak(input: string): string {
  const bersih = input.trim().toUpperCase().replace(/[\s-]+/g, "");
  if (bersih.startsWith("CD") && bersih.length === 10) {
    return `CD-${bersih.slice(2, 6)}-${bersih.slice(6, 10)}`;
  }
  return input.trim().toUpperCase();
}

export function validasiKodeLacak(kode: string): boolean {
  return POLA_KODE_LACAK.test(kode);
}
