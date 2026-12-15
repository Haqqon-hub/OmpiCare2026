import { describe, it, expect } from "vitest";
import {
  sanitizeTeks,
  sensorPII,
  sanitizeTeksPublik,
  sanitizeUrl,
} from "@/lib/sanitize";

// ASUMSI sementara QA (belum ada dokumen spesifikasi resmi sanitize di repo):
//   sanitizeTeks(input, maxPanjang?): string       — hapus HTML/XSS & karakter kontrol, rapikan spasi
//   sensorPII(input): string                       — sensor email, NIK 16 digit, nomor HP Indonesia
//   sanitizeTeksPublik(input, maxPanjang?): string — gabungan sanitizeTeks + sensorPII untuk tampilan publik
//   sanitizeUrl(url): string | null                — hanya izinkan http/https, tolak skema berbahaya

describe("sanitize.ts — sanitizeTeks() anti-XSS & normalisasi teks", () => {
  it("mempertahankan teks laporan biasa apa adanya", () => {
    expect(sanitizeTeks("Nasi berbau asam dan lauk basi di SDN 01.")).toBe(
      "Nasi berbau asam dan lauk basi di SDN 01."
    );
  });

  it("menghapus tag <script> beserta isinya", () => {
    expect(sanitizeTeks("Makanan basi<script>alert('xss')</script> parah")).toBe("Makanan basi parah");
    expect(sanitizeTeks("<SCRIPT src='evil.js'>steal()</SCRIPT>Aman")).toBe("Aman");
  });

  it("menghapus tag <style> beserta isinya", () => {
    expect(sanitizeTeks("<style>body{display:none}</style>Laporan valid")).toBe("Laporan valid");
  });

  it("menghapus tag HTML dan atribut event handler", () => {
    expect(sanitizeTeks('<img src=x onerror="alert(1)"><b>Lauk basi</b>')).toBe("Lauk basi");
    expect(sanitizeTeks("<svg/onload=alert(1)>Perlu dicek")).toBe("Perlu dicek");
  });

  it("tetap mempertahankan simbol perbandingan matematika bukan tag HTML", () => {
    expect(sanitizeTeks("Porsi < 50 gram dan suhu > 40 derajat")).toBe(
      "Porsi < 50 gram dan suhu > 40 derajat"
    );
  });

  it("menghapus karakter kontrol dan zero-width, tapi menjaga baris baru normal", () => {
    expect(sanitizeTeks("Baris 1\u0000\u200B\r\nBaris 2\uFEFF")).toBe("Baris 1\nBaris 2");
  });

  it("merapikan spasi ganda, spasi tepi, dan baris kosong berlebih", () => {
    expect(sanitizeTeks("   Nasi   basi \t sekali\n\n\n\nTolong cek   ")).toBe(
      "Nasi basi sekali\n\nTolong cek"
    );
  });

  it("membatasi panjang teks bila maxPanjang diberikan", () => {
    expect(sanitizeTeks("Makanan tidak layak konsumsi", 13)).toBe("Makanan tidak");
    expect(sanitizeTeks("Pendek", 100)).toBe("Pendek");
  });

  it("input kosong atau hanya tag/spasi → string kosong", () => {
    expect(sanitizeTeks("")).toBe("");
    expect(sanitizeTeks("   <script>x()</script>  ")).toBe("");
  });
});

describe("sanitize.ts — sensorPII() perlindungan privasi pelapor/siswa", () => {
  it("menyensor nomor HP Indonesia berbagai format (08, +62, 62)", () => {
    expect(sensorPII("Hubungi 081234567890 segera")).toBe("Hubungi [NO_HP DISENSOR] segera");
    expect(sensorPII("WA: 0812-3456-7890")).toBe("WA: [NO_HP DISENSOR]");
    expect(sensorPII("Kontak +62 812 3456 7890")).toBe("Kontak [NO_HP DISENSOR]");
    expect(sensorPII("Telp 628123456789")).toBe("Telp [NO_HP DISENSOR]");
  });

  it("menyensor NIK 16 digit (tidak salah dikenali sebagai nomor HP)", () => {
    expect(sensorPII("NIK pelapor 3271012345678901")).toBe("NIK pelapor [NIK DISENSOR]");
    expect(sensorPII("NIK 0812345678901234")).toBe("NIK [NIK DISENSOR]");
  });

  it("menyensor alamat email", () => {
    expect(sensorPII("Kirim ke guru.sdn01@sekolah.sch.id ya")).toBe(
      "Kirim ke [EMAIL DISENSOR] ya"
    );
  });

  it("menyensor beberapa PII dalam satu teks sekaligus", () => {
    const teks = "Hubungi budi@mail.com atau 0813-9988-7766 (NIK 3174010101900001)";
    expect(sensorPII(teks)).toBe(
      "Hubungi [EMAIL DISENSOR] atau [NO_HP DISENSOR] (NIK [NIK DISENSOR])"
    );
  });

  it("TIDAK menyensor angka biasa di kronologi (jumlah siswa, jam, tanggal, porsi)", () => {
    const teks = "35 siswa kelas 8 sakit pukul 10:30 pada 12-06-2026 dari 150 porsi";
    expect(sensorPII(teks)).toBe(teks);
  });
});

describe("sanitize.ts — sanitizeTeksPublik()", () => {
  it("menghapus XSS sekaligus menyensor PII untuk tampilan publik", () => {
    const raw = "<b>Kronologi:</b> <script>x()</script>WA ortu 0812-1111-2222 / ortu@mail.com";
    expect(sanitizeTeksPublik(raw)).toBe(
      "Kronologi: WA ortu [NO_HP DISENSOR] / [EMAIL DISENSOR]"
    );
  });

  it("mendukung batas panjang maxPanjang", () => {
    expect(sanitizeTeksPublik("  <b>Makanan basi</b> di kelas  ", 12)).toBe("Makanan basi");
  });
});

describe("sanitize.ts — sanitizeUrl()", () => {
  it("menerima URL http dan https yang valid", () => {
    expect(sanitizeUrl("https://ompicare.id/bukti/123")).toBe("https://ompicare.id/bukti/123");
    expect(sanitizeUrl("  http://example.com/foto.jpg  ")).toBe("http://example.com/foto.jpg");
  });

  it.each([
    ["javascript:", "javascript:alert(1)"],
    ["JAVASCRIPT huruf besar", "JAVASCRIPT:alert(1)"],
    ["javascript dengan karakter kontrol", "java\u0000script:alert(1)"],
    ["data: HTML", "data:text/html,<script>alert(1)</script>"],
    ["vbscript:", "vbscript:msgbox(1)"],
    ["file:", "file:///etc/passwd"],
    ["string kosong", ""],
    ["bukan URL", "ini bukan url"],
  ])("menolak URL tidak aman / tidak valid: %s", (_label, input) => {
    expect(sanitizeUrl(input)).toBeNull();
  });
});

describe("sanitize.ts — butuh keputusan tim", () => {
  it.todo("[AMBIGU] apakah nama orang/siswa atau nomor telepon rumah (021-xxx) juga perlu disensor otomatis?");
  it.todo("[AMBIGU] batas panjang maksimum (maxPanjang) resmi untuk kronologi laporan dan hak jawab dapur?");
  it.todo("[AMBIGU] apakah karakter HTML (<, >) di-strip sebagai tag atau di-escape (&lt;, &gt;)?");
  it.todo("[AMBIGU] apakah sanitizeUrl perlu mengizinkan path relatif internal (mis. /storage/bukti/1.jpg)?");
  it.todo("[AMBIGU] apakah moderasi kata kasar / ujaran kebencian / doxxing masuk ke sanitize.ts atau modul moderasi terpisah?");
});
