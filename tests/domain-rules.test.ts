import { describe, it, expect } from "vitest";
import {
  hitungSkorLaporanServer, cekDuplikatServer, evaluasiNaikKeSinyal,
  butuhPersetujuanDuaAdmin, hitungReputasiServer, hitungTrustScoreServer,
  sanitizeCatatanPII, buatKandidatKodeLacak, hitungJarakKm,
} from "@/lib/server/domain-rules";

// Menguji kode yang BENAR-BENAR dipakai aplikasi (lib/server/domain-rules.ts).
// Nilai yang diharapkan berasal dari docs/TRUST_AND_SAFETY.md.
// Catatan: file itu mengimpor "server-only"; vitest.config.mts memetakannya ke stub kosong.
//
// it.fails(...) = BUG yang sudah dikonfirmasi: test ini lulus selama bug masih ada,
// dan akan MERAH saat bug diperbaiki, lalu ubah menjadi it(...) biasa.

/* ------------------------------ skor laporan ------------------------------ */
const base = {
  peran: "publik", tingkat: "darurat", kategori: ["gejala"], reputasi: 1.0,
  adaBuktiMedis: false, umurAkunHari: 30, duplikat: false,
} as const;
const skor = (o: object = {}) => hitungSkorLaporanServer({ ...base, ...o } as any);
const fotoOk = { fotoLolosModerasi: true, fotoUmurJam: 1 };

describe("hitungSkorLaporanServer", () => {
  it("contoh resmi §3: 1.25 / 3.00 / 0.50", () => {
    expect(skor(fotoOk)).toBe(1.25);
    expect(skor({ peran: "guru" })).toBe(3.0);
    expect(skor({ umurAkunHari: 2 })).toBe(0.5);
  });
  it.each([["publik", 1], ["siswa", 1], ["guru", 3], ["sekolah", 3], ["puskesmas", 5]] as const)(
    "bobot peran %s = %d", (peran, w) => expect(skor({ peran })).toBe(w));
  it("kualitas = 0.5; apresiasi = 0; kualitas hanya porsi_kurang = 0", () => {
    expect(skor({ tingkat: "kualitas", kategori: ["basi"] })).toBe(0.5);
    expect(skor({ tingkat: "apresiasi", kategori: ["menu_enak"] })).toBe(0);
    expect(skor({ tingkat: "kualitas", kategori: ["porsi_kurang"] })).toBe(0);
  });
  it("faktor bukti: foto ≤48 jam +0.25, >48 jam tidak, medis +0.5, maks 1.75", () => {
    expect(skor({ fotoLolosModerasi: true, fotoUmurJam: 48 })).toBe(1.25);
    expect(skor({ fotoLolosModerasi: true, fotoUmurJam: 49 })).toBe(1.0);
    expect(skor({ fotoLolosModerasi: false, fotoUmurJam: 1 })).toBe(1.0);
    expect(skor({ adaBuktiMedis: true })).toBe(1.5);
    expect(skor({ ...fotoOk, adaBuktiMedis: true })).toBe(1.75);
  });
  it("independensi: akun <7 hari ×0.5; jarak >10 km ×0.5; keduanya 0.25", () => {
    expect(skor({ umurAkunHari: 6 })).toBe(0.5);
    expect(skor({ umurAkunHari: 7 })).toBe(1.0);
    expect(skor({ jarakKm: 10 })).toBe(1.0);
    expect(skor({ jarakKm: 10.1 })).toBe(0.5);
    expect(skor({ jarakKm: null })).toBe(1.0);
    expect(skor({ umurAkunHari: 2, jarakKm: 25 })).toBe(0.25);
  });
  it("duplikat = 0; kombinasi guru×rep1.5×1.75 = 7.88 (dibulatkan)", () => {
    expect(skor({ peran: "puskesmas", ...fotoOk, adaBuktiMedis: true, duplikat: true })).toBe(0);
    expect(skor({ peran: "guru", reputasi: 1.5, ...fotoOk, adaBuktiMedis: true })).toBe(7.88);
  });
  it("reputasi di luar 0.5–1.5 dibatasi", () => {
    expect(skor({ reputasi: 9 })).toBe(1.5);
    expect(skor({ reputasi: 0 })).toBe(0.5);
  });
  it.todo("[AMBIGU] tingkat darurat + kategori hanya porsi_kurang: server memberi 1.0, lib/scoring.ts memberi 0");
  it.todo("[AMBIGU] bobot peran 'admin' = 5.0 di server; dokumen tidak mendefinisikan (apakah admin boleh melapor?)");
});

/* -------------------------------- duplikat -------------------------------- */
describe("cekDuplikatServer", () => {
  const t0 = new Date("2026-12-07T12:00:00Z");
  const ago = (j: number) => new Date(t0.getTime() - j * 3600_000).toISOString();
  const lama = (o: object = {}) => ({ pelapor_id: "A", sppg_id: "D1", device_hash: "dev1", ip_hash: "ip1", created_at: ago(0.5), ...o });
  const baru = { pelapor_id: "A", sppg_id: "D1", device_hash: "dev9", ip_hash: "ip9", waktu: t0 };

  it("akun sama + dapur sama <24 jam → duplikat; >24 jam → bukan", () => {
    expect(cekDuplikatServer(baru, [lama({ created_at: ago(23.9) })])).toBe(true);
    expect(cekDuplikatServer(baru, [lama({ created_at: ago(24.1) })])).toBe(false);
  });
  it("dapur berbeda → bukan duplikat", () => {
    expect(cekDuplikatServer(baru, [lama({ sppg_id: "D2" })])).toBe(false);
  });
  it("device atau IP sama <1 jam (akun beda) → duplikat; >1 jam → bukan", () => {
    const b = { ...baru, pelapor_id: "B" };
    expect(cekDuplikatServer({ ...b, device_hash: "dev1" }, [lama({ created_at: ago(0.9) })])).toBe(true);
    expect(cekDuplikatServer({ ...b, ip_hash: "ip1" }, [lama({ created_at: ago(0.9) })])).toBe(true);
    expect(cekDuplikatServer({ ...b, device_hash: "dev1", ip_hash: "ip1" }, [lama({ created_at: ago(1.1) })])).toBe(false);
  });
  it("hash kosong tidak dianggap sama", () => {
    const b = { pelapor_id: "B", sppg_id: "D1", device_hash: null, ip_hash: null, waktu: t0 };
    expect(cekDuplikatServer(b, [lama({ pelapor_id: "C", device_hash: null, ip_hash: null, created_at: ago(0.2) })])).toBe(false);
  });
  it("laporan yang lebih baru dari laporan ini diabaikan", () => {
    expect(cekDuplikatServer(baru, [lama({ created_at: new Date(t0.getTime() + 60_000).toISOString() })])).toBe(false);
  });
  it.todo("[AMBIGU] device_hash 'user agent + layar' dan IP bersama (Wi-Fi sekolah): laporan sah dari satu sekolah bisa dinilai duplikat (D-07)");
});

/* ------------------------------ naik ke Sinyal ----------------------------- */
describe("evaluasiNaikKeSinyal", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  const jamLalu = (j: number) => new Date(now.getTime() - j * 3600_000).toISOString();
  const lap = (id: string, s: number, j = 1, duplikat = false) => ({ pelapor_id: id, skor: s, duplikat, created_at: jamLalu(j) });

  it("total tepat 3.0 + 2 pelapor → Sinyal", () => {
    expect(evaluasiNaikKeSinyal([lap("A", 1.5), lap("B", 1.5)], now).memenuhiSinyal).toBe(true);
  });
  it("total 2.99 + 2 pelapor → belum", () => {
    expect(evaluasiNaikKeSinyal([lap("A", 1.5), lap("B", 1.49)], now).memenuhiSinyal).toBe(false);
  });
  it("skor ≥ 3.0 tapi 1 pelapor (1 guru) → belum", () => {
    expect(evaluasiNaikKeSinyal([lap("G", 3.0)], now).memenuhiSinyal).toBe(false);
  });
  it("laporan >24 jam tidak ikut skor 24 jam", () => {
    const r = evaluasiNaikKeSinyal([lap("A", 2.0, 25), lap("B", 1.0, 1)], now);
    expect(r.skor24Jam).toBe(1.0);
    expect(r.memenuhiSinyal).toBe(false);
  });
  it("duplikat / skor 0 bukan pelapor independen", () => {
    const r = evaluasiNaikKeSinyal([lap("A", 3.0), lap("B", 0, 1, true)], now);
    expect(r.pelaporIndependen).toBe(1);
    expect(r.memenuhiSinyal).toBe(false);
  });
  it("pelapor yang sama dua kali dihitung satu", () => {
    expect(evaluasiNaikKeSinyal([lap("A", 1.5), lap("A", 1.5, 2)], now).pelaporIndependen).toBe(1);
  });
  // PERILAKU SAAT INI, belum diputuskan tim (D-17): pelapor independen dihitung dari
  // SELURUH kasus (jendela 72 jam), bukan hanya laporan dalam 24 jam terakhir.
  it("[KARAKTERISASI] laporan 60 jam lalu (skor 0.5) tetap dihitung pelapor independen", () => {
    const r = evaluasiNaikKeSinyal([lap("LAMA", 0.5, 60), lap("GURU", 3.0, 1)], now);
    expect(r.skor24Jam).toBe(3.0);
    expect(r.pelaporIndependen).toBe(2);
    expect(r.memenuhiSinyal).toBe(true); // jika 'independen' dibatasi 24 jam, ini seharusnya false
  });
});

/* ---------------------------- persetujuan 2 admin --------------------------- */
describe("butuhPersetujuanDuaAdmin (§8)", () => {
  it("tolak kasus ≥ Waspada → ya", () => {
    expect(butuhPersetujuanDuaAdmin("waspada", "ditolak")).toBe(true);
    expect(butuhPersetujuanDuaAdmin("terkonfirmasi", "ditolak")).toBe(true);
  });
  it("tolak kasus di bawah Waspada → tidak", () => {
    expect(butuhPersetujuanDuaAdmin("masuk", "ditolak")).toBe(false);
    expect(butuhPersetujuanDuaAdmin("sinyal", "ditolak")).toBe(false);
  });
  it("tutup kasus Terkonfirmasi → ya; tutup Waspada → tidak", () => {
    expect(butuhPersetujuanDuaAdmin("terkonfirmasi", "selesai")).toBe(true);
    expect(butuhPersetujuanDuaAdmin("waspada", "selesai")).toBe(false);
  });
});

/* -------------------------------- reputasi --------------------------------- */
describe("hitungReputasiServer", () => {
  it("rumus + batas", () => {
    expect(hitungReputasiServer(0, 0)).toBe(1.0);
    expect(hitungReputasiServer(3, 1)).toBe(1.05);
    expect(hitungReputasiServer(5, 0)).toBe(1.5);
    expect(hitungReputasiServer(10, 0)).toBe(1.5);
    expect(hitungReputasiServer(0, 2)).toBe(0.5);
    expect(hitungReputasiServer(0, 9)).toBe(0.5);
  });
  it.todo("[VERIFIKASI] kasus-service.ts: bagaimana terverifikasi/ditolakPalsu dihitung? (laporan tidak punya kolom statusnya, D-02)");
});

/* ---------------------------------- trust ---------------------------------- */
describe("hitungTrustScoreServer", () => {
  const t = (o: object = {}) => hitungTrustScoreServer({ slhs_status: "aktif", kasus90Hari: [], rataJamHakJawab: null, apresiasi30Hari: 0, ...o } as any);

  it("tanpa kasus, SLHS aktif = 90 (40+30+20+0)", () => expect(t().skor).toBe(90));
  it("SLHS: segera berakhir 25, tidak ada/kedaluwarsa 0", () => {
    expect(t({ slhs_status: "segera_berakhir" }).skor).toBe(75);
    expect(t({ slhs_status: "tidak_ada" }).skor).toBe(50);
    expect(t({ slhs_status: "kedaluwarsa" }).skor).toBe(50);
  });
  it("insiden: Waspada −10, Terkonfirmasi −20, minimal 0", () => {
    expect(t({ kasus90Hari: [{ level: "waspada", hasil_akhir: null }] }).skor).toBe(80);
    expect(t({ kasus90Hari: [{ level: "terkonfirmasi", hasil_akhir: null }] }).skor).toBe(70);
    expect(t({ kasus90Hari: Array(3).fill({ level: "terkonfirmasi", hasil_akhir: null }) }).skor).toBe(60);
  });
  it("kasus Selesai 'tidak terbukti' tidak mengurangi; Selesai 'terbukti' = −20", () => {
    expect(t({ kasus90Hari: [{ level: "selesai", hasil_akhir: "tidak_terbukti" }] }).skor).toBe(90);
    expect(t({ kasus90Hari: [{ level: "selesai", hasil_akhir: "terbukti" }] }).skor).toBe(70);
  });
  it("kasus Masuk/Sinyal/Ditolak tidak dihitung", () => {
    for (const level of ["masuk", "sinyal", "ditolak"] as const)
      expect(t({ kasus90Hari: [{ level, hasil_akhir: null }] }).skor).toBe(90);
  });
  it("responsivitas: <24 jam 20, <72 jam 10, lainnya 0", () => {
    expect(t({ rataJamHakJawab: 12 }).skor).toBe(90);
    expect(t({ rataJamHakJawab: 48 }).skor).toBe(80);
    expect(t({ rataJamHakJawab: 100 }).skor).toBe(70);
  });
  it("apresiasi: min(10, n/2); skor dibulatkan ke bilangan bulat (kolom smallint)", () => {
    expect(t({ apresiasi30Hari: 4 }).skor).toBe(92);
    expect(t({ apresiasi30Hari: 5 }).skor).toBe(93); // 92.5 dibulatkan ke atas
    expect(t({ apresiasi30Hari: 99 }).skor).toBe(100);
  });
  it("label: ≥80 Baik, 60–79 Cukup, <60 Perlu perhatian", () => {
    expect(t({ rataJamHakJawab: 48 }).label).toBe("Baik"); // 80
    expect(t({ rataJamHakJawab: 100 }).label).toBe("Cukup"); // 70
    expect(t({ slhs_status: "tidak_ada", rataJamHakJawab: 100 }).label).toBe("Perlu perhatian"); // 30+0+... = 30
  });
  it.fails("BUG?: kasus Selesai yang tidak pernah mencapai Waspada (mis. ditutup dari Sinyal) seharusnya tidak mengurangi skor", () => {
    // Kode saat ini: level 'selesai' tanpa hasil_akhir dihitung −10. §9 hanya mengurangi kasus Waspada/Terkonfirmasi.
    expect(t({ kasus90Hari: [{ level: "selesai", hasil_akhir: null }] }).skor).toBe(90);
  });
  it.todo("[VERIFIKASI] kasus-service.ts: dapur yang punya kasus tetapi TIDAK pernah menanggapi: rataJamHakJawab null (=20 poin)?");
  it.todo("[VERIFIKASI] kasus-service.ts: jendela 90 hari dihitung dari dibuka_at atau ditutup_at?");
});

/* ------------------------------ sanitasi catatan --------------------------- */
describe("sanitizeCatatanPII (§10)", () => {
  const s = (t: string) => sanitizeCatatanPII(t);
  it("null/kosong → null", () => { expect(s("")).toBeNull(); expect(s("   ")).toBeNull(); expect(sanitizeCatatanPII(null)).toBeNull(); });
  it("email disensor", () => expect(s("kirim ke a.b@mail.com ya")).toBe("kirim ke [email-disensor] ya"));
  it("NIK 16 digit disensor", () => expect(s("NIK 3201123456789012")).toBe("NIK [nik-disensor]"));
  it.each(["081234567890", "+6281234567890", "0812 3456 7890", "0812-3456-7890", "0812.3456.7890"])(
    "telepon %s disensor", (no) => expect(s(`hubungi ${no}`)).toBe("hubungi [telepon-disensor]"));
  it("teks biasa tidak diubah", () => expect(s("nasi basi dan bau sejak jam 10")).toBe("nasi basi dan bau sejak jam 10"));
  it("hasil maksimal 500 karakter", () => expect(s("a".repeat(900))!.length).toBe(500));

  // BUG TERKONFIRMASI (dijalankan): lolos tanpa disensor
  it.fails("BUG: '+62 812-3456-7890' (spasi setelah +62) harus disensor", () => {
    expect(s("hubungi +62 812-3456-7890")).toBe("hubungi [telepon-disensor]");
  });
  it.fails("BUG: '+62-812-3456-7890' (tanda hubung setelah +62) harus disensor", () => {
    expect(s("hubungi +62-812-3456-7890")).toBe("hubungi [telepon-disensor]");
  });
  it.fails("BUG: NIK dengan spasi '3201 1234 5678 9012' harus disensor", () => {
    expect(s("NIK 3201 1234 5678 9012")).toBe("NIK [nik-disensor]");
  });
  it.fails("BUG: angka biasa yang memuat '62'+'8x' tidak boleh terpotong (over-masking)", () => {
    expect(s("id 20462812345678 selesai")).toBe("id 20462812345678 selesai");
  });
});

/* -------------------------------- kode lacak -------------------------------- */
describe("buatKandidatKodeLacak", () => {
  it("format CD-YYMM-NNNN dari tanggal yang diberikan", () => {
    expect(buatKandidatKodeLacak(new Date(2026, 11, 7))).toMatch(/^CD-2612-\d{4}$/);
    expect(buatKandidatKodeLacak(new Date(2027, 0, 1))).toMatch(/^CD-2701-\d{4}$/);
  });
  it("angka urut selalu 4 digit (ada nol di depan)", () => {
    for (let i = 0; i < 200; i++) expect(buatKandidatKodeLacak(new Date(2026, 5, 1))).toMatch(/^CD-2606-\d{4}$/);
  });
  it.todo("[KEAMANAN] Math.random + hanya 10.000 kemungkinan/bulan: kode bisa ditebak; /lacak perlu rate limit");
  it.todo("[VERIFIKASI] route laporan mengulang saat kode bentrok (kolom kode_lacak UNIQUE)?");
});

describe("hitungJarakKm", () => {
  it("titik sama = 0; Jakarta–Bandung kira-kira 110–125 km", () => {
    expect(hitungJarakKm(-6.2, 106.8, -6.2, 106.8)).toBe(0);
    const d = hitungJarakKm(-6.2088, 106.8456, -6.9175, 107.6191);
    expect(d).toBeGreaterThan(110); expect(d).toBeLessThan(125);
  });
});
