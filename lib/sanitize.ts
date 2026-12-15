// IMPLEMENTASI REFERENSI dari QA, hanya untuk memverifikasi test (bukan kode tim).
// Catatan: aturan pasti menunggu konfirmasi spesifikasi tim (lihat it.todo di tests/sanitize.test.ts).

const REGEX_SCRIPT = /<script\b[^>]*>[\s\S]*?(?:<\/script>|$)/gi;
const REGEX_STYLE = /<style\b[^>]*>[\s\S]*?(?:<\/style>|$)/gi;
const REGEX_HTML_TAG = /<\/?[a-zA-Z!][^>]*>/g;
const REGEX_KONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\uFEFF]/g;

const REGEX_EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const REGEX_NIK = /(?<!\d)\d{16}(?!\d)/g;
const REGEX_HP_ID = /(?<!\d)(?:\+62|62|0)[\s-]?8(?:\d[\s-]?){7,11}\d(?!\d)/g;

export const sanitizeTeks = (input: string, maxPanjang?: number): string => {
  let hasil = input
    .replace(REGEX_SCRIPT, "")
    .replace(REGEX_STYLE, "")
    .replace(REGEX_HTML_TAG, "")
    .replace(/\r\n?/g, "\n")
    .replace(REGEX_KONTROL, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (maxPanjang !== undefined && maxPanjang >= 0 && hasil.length > maxPanjang) {
    hasil = hasil.slice(0, maxPanjang).trimEnd();
  }
  return hasil;
};

export const sensorPII = (input: string): string =>
  input
    .replace(REGEX_EMAIL, "[EMAIL DISENSOR]")
    .replace(REGEX_NIK, "[NIK DISENSOR]")
    .replace(REGEX_HP_ID, "[NO_HP DISENSOR]");

export const sanitizeTeksPublik = (input: string, maxPanjang?: number): string => {
  const hasil = sensorPII(sanitizeTeks(input));
  if (maxPanjang !== undefined && maxPanjang >= 0 && hasil.length > maxPanjang) {
    return hasil.slice(0, maxPanjang).trimEnd();
  }
  return hasil;
};

export const sanitizeUrl = (url: string): string | null => {
  const bersih = url.replace(REGEX_KONTROL, "").trim();
  if (!bersih) return null;
  try {
    const parsed = new URL(bersih);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.href;
  } catch {
    return null;
  }
};
