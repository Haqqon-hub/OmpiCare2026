import { describe, it, expect } from "vitest";
import { hitungSkorLaporan, isDuplikat } from "@/lib/scoring";

// Sumber: docs/TRUST_AND_SAFETY.md §2 dan §3
// skor = bobot_peran × faktor_tingkat × faktor_reputasi × faktor_bukti × faktor_independensi
// ASUMSI signature (repo belum punya lib/*.ts — sesuaikan dengan implementasi):
//   hitungSkorLaporan(input): number
//   isDuplikat(baru, riwayat): boolean
const base = {
  peran: "publik" as "publik" | "siswa" | "guru" | "sekolah" | "puskesmas",
  tingkat: "darurat" as "darurat" | "kualitas" | "porsi_kurang" | "apresiasi",
  reputasi: 1.0,
  foto: undefined as undefined | { lolosModerasi: boolean; umurJam: number },
  buktiMedis: false,
  umurAkunHari: 30,
  jarakKm: undefined as number | undefined,
  duplikat: false,
};
const s = (o: Partial<typeof base> = {}) => hitungSkorLaporan({ ...base, ...o });
const fotoOk = { lolosModerasi: true, umurJam: 1 };

describe("scoring.ts — contoh resmi di dokumen §3", () => {
  it("orang tua, darurat, foto, akun lama = 1.25", () => expect(s({ foto: fotoOk })).toBeCloseTo(1.25));
  it("guru, darurat, tanpa bukti = 3.00", () => expect(s({ peran: "guru" })).toBeCloseTo(3.0));
  it("akun baru, darurat = 0.50", () => expect(s({ umurAkunHari: 2 })).toBeCloseTo(0.5));
});

describe("scoring.ts — bobot peran (§2)", () => {
  it.each([["publik", 1], ["siswa", 1], ["guru", 3], ["sekolah", 3], ["puskesmas", 5]] as const)(
    "%s = %d", (peran, w) => expect(s({ peran })).toBeCloseTo(w));
});

describe("scoring.ts — faktor tingkat", () => {
  it("kualitas = 0.5", () => expect(s({ tingkat: "kualitas" })).toBeCloseTo(0.5));
  it("porsi kurang = 0 (tidak dihitung ke klaster)", () => expect(s({ tingkat: "porsi_kurang" })).toBe(0));
  it("apresiasi = 0", () => expect(s({ tingkat: "apresiasi" })).toBe(0));
});

describe("scoring.ts — faktor reputasi", () => {
  it("0.5 dan 1.5 dipakai apa adanya", () => {
    expect(s({ reputasi: 0.5 })).toBeCloseTo(0.5);
    expect(s({ reputasi: 1.5 })).toBeCloseTo(1.5);
  });
});

describe("scoring.ts — faktor bukti", () => {
  it("foto lolos moderasi, ≤ 48 jam: +0.25", () => expect(s({ foto: { lolosModerasi: true, umurJam: 48 } })).toBeCloseTo(1.25));
  it("foto > 48 jam: tidak ada bonus", () => expect(s({ foto: { lolosModerasi: true, umurJam: 49 } })).toBeCloseTo(1.0));
  it("foto belum/tidak lolos moderasi: tidak ada bonus", () => expect(s({ foto: { lolosModerasi: false, umurJam: 1 } })).toBeCloseTo(1.0));
  it("bukti medis saja: +0.5", () => expect(s({ buktiMedis: true })).toBeCloseTo(1.5));
  it("foto + bukti medis = 1.75 (maksimum)", () => expect(s({ foto: fotoOk, buktiMedis: true })).toBeCloseTo(1.75));
});

describe("scoring.ts — faktor independensi", () => {
  it("umur akun 6 hari: ×0.5", () => expect(s({ umurAkunHari: 6 })).toBeCloseTo(0.5));
  it("umur akun tepat 7 hari: normal (aturan '< 7 hari')", () => expect(s({ umurAkunHari: 7 })).toBeCloseTo(1.0));
  it("jarak tepat 10 km: normal; 10.1 km: ×0.5", () => {
    expect(s({ jarakKm: 10 })).toBeCloseTo(1.0);
    expect(s({ jarakKm: 10.1 })).toBeCloseTo(0.5);
  });
  it("lokasi tidak diizinkan (jarak undefined): tidak ada penalti", () => expect(s({ jarakKm: undefined })).toBeCloseTo(1.0));
  it("akun baru + jauh: 0.5 × 0.5 = 0.25", () => expect(s({ umurAkunHari: 2, jarakKm: 25 })).toBeCloseTo(0.25));
  it("duplikat = 0 apa pun faktor lainnya", () => expect(s({ peran: "puskesmas", foto: fotoOk, buktiMedis: true, duplikat: true })).toBe(0));
});

describe("scoring.ts — kombinasi", () => {
  it("guru × darurat × rep 1.5 × bukti 1.75 = 7.875", () => {
    expect(s({ peran: "guru", reputasi: 1.5, foto: fotoOk, buktiMedis: true })).toBeCloseTo(7.875);
  });
  it("skor tidak pernah negatif atau NaN", () => {
    const v = s({ reputasi: 0.5, umurAkunHari: 0, jarakKm: 999, tingkat: "kualitas" });
    expect(v).toBeGreaterThanOrEqual(0);
    expect(Number.isNaN(v)).toBe(false);
  });
});

describe("scoring.ts — deteksi duplikat (§3)", () => {
  const t0 = new Date("2026-12-06T12:00:00Z");
  const ago = (jam: number) => new Date(t0.getTime() - jam * 3600_000);
  const lama = (o: object = {}) => ({ akunId: "A", dapurId: "D1", deviceHash: "dev1", ipHash: "ip1", waktu: ago(0.5), ...o });
  const baru = { akunId: "A", dapurId: "D1", deviceHash: "dev9", ipHash: "ip9", waktu: t0 };

  it("akun sama + dapur sama dalam 24 jam → duplikat", () => expect(isDuplikat(baru, [lama({ waktu: ago(23.9) })])).toBe(true));
  it("akun sama + dapur sama setelah 24 jam → bukan duplikat", () => expect(isDuplikat(baru, [lama({ waktu: ago(24.1) })])).toBe(false));
  it("akun sama + dapur BERBEDA → bukan duplikat", () => expect(isDuplikat(baru, [lama({ dapurId: "D2" })])).toBe(false));
  it("device sama + dapur sama dalam 1 jam → duplikat", () => {
    expect(isDuplikat({ ...baru, akunId: "B", deviceHash: "dev1" }, [lama({ waktu: ago(0.9) })])).toBe(true);
  });
  it("IP sama + dapur sama dalam 1 jam → duplikat", () => {
    expect(isDuplikat({ ...baru, akunId: "B", ipHash: "ip1" }, [lama({ waktu: ago(0.9) })])).toBe(true);
  });
  it("device/IP sama setelah 1 jam (akun beda) → bukan duplikat", () => {
    expect(isDuplikat({ ...baru, akunId: "B", deviceHash: "dev1", ipHash: "ip1" }, [lama({ waktu: ago(1.1) })])).toBe(false);
  });
  it("device sama tapi dapur BERBEDA → bukan duplikat", () => {
    expect(isDuplikat({ ...baru, akunId: "B", deviceHash: "dev1" }, [lama({ dapurId: "D2", waktu: ago(0.2) })])).toBe(false);
  });

  it("skenario dokumen: 20 akun baru dari 1 HP → pertama 0.5, sisanya 0", () => {
    const riwayat: ReturnType<typeof lama>[] = [];
    const hasil: number[] = [];
    for (let i = 0; i < 20; i++) {
      const lap = { akunId: `akun${i}`, dapurId: "D1", deviceHash: "HP1", ipHash: "ipX", waktu: new Date(t0.getTime() + i * 60_000) };
      const dup = isDuplikat(lap, riwayat);
      hasil.push(s({ umurAkunHari: 0, duplikat: dup }));
      riwayat.push(lap);
    }
    expect(hasil[0]).toBeCloseTo(0.5);
    expect(hasil.slice(1).every((x) => x === 0)).toBe(true);
    expect(hasil.reduce((a, b) => a + b, 0)).toBeLessThan(s({ peran: "guru" })); // lebih kecil dari 1 laporan guru
  });
});

describe("scoring.ts — butuh keputusan tim", () => {
  it.todo("[AMBIGU] tepat 24 jam / tepat 1 jam: masih duplikat atau tidak? ('dalam 24 jam terakhir')");
  it.todo("[AMBIGU] umur akun dihitung dari pembuatan akun atau verifikasi OTP?");
  it.todo("[AMBIGU] validasi tanggal kejadian ≤ 48 jam: ditolak di API (400) atau hanya skor? Fungsi/lokasinya belum ditentukan");
  it.todo("[AMBIGU] apakah faktor_independensi 0.5 (akun baru) dan 0.5 (jarak) memang dikalikan (0.25)? Dokumen hanya menyebut 'dikali 0.5'");
});
