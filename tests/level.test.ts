import { describe, it, expect } from "vitest";
import {
  hitungLevel,
  hitungSkorKasus24Jam,
  kelompokkanKasus,
  visibilitasPublik,
  penerimaPeringatan,
  bolehEksekusi,
  transisiStatusValid,
} from "@/lib/level";

// Sumber: docs/TRUST_AND_SAFETY.md §4, §8, dan docs/PEMBAGIAN_TUGAS (skenario 5–8, 11–12)
const now = new Date("2026-12-06T12:00:00Z");
const jamLalu = (j: number) => new Date(now.getTime() - j * 3600_000);
const lap = (pelaporId: string, skor: number, jam = 1) => ({ pelaporId, skor, waktu: jamLalu(jam) });
const kasus = (o: object = {}) => ({
  laporan: [lap("A", 1.0)],
  konfirmasi: null as null | { oleh: "sekolah" | "guru" | "puskesmas" },
  disetujuAdmin: false,
  hasilLab: null as null | "positif" | "negatif",
  tindakLanjut: false,
  ditolak: false,
  ...o,
});
const sinyal = { laporan: [lap("A", 1.5), lap("B", 1.5)] }; // total 3.0, 2 pelapor

describe("level.ts — Masuk → Sinyal (skor 24 jam ≥ 3.0 DAN ≥ 2 pelapor independen)", () => {
  it("1 laporan → Masuk", () => expect(hitungLevel(kasus(), now)).toBe("masuk"));
  it("total tepat 3.0 dan 2 pelapor → Sinyal", () => expect(hitungLevel(kasus(sinyal), now)).toBe("sinyal"));
  it("total 2.99 dan 2 pelapor → tetap Masuk", () => {
    expect(hitungLevel(kasus({ laporan: [lap("A", 1.5), lap("B", 1.49)] }), now)).toBe("masuk");
  });
  it("total ≥ 3.0 tapi hanya 1 pelapor (1 guru, skor 3.0) → tetap Masuk", () => {
    expect(hitungLevel(kasus({ laporan: [lap("G", 3.0)] }), now)).toBe("masuk");
  });
  it("hanya laporan dalam 24 jam terakhir yang dijumlah", () => {
    // A (2.0) di 25 jam lalu tidak dihitung → total 24 jam = 1.0
    expect(hitungLevel(kasus({ laporan: [lap("A", 2.0, 25), lap("B", 1.0, 1)] }), now)).toBe("masuk");
  });
  it("laporan duplikat (skor 0) tidak dihitung sebagai pelapor independen", () => {
    // A 3.0 + B 0 (duplikat) → hanya 1 pelapor efektif
    expect(hitungLevel(kasus({ laporan: [lap("A", 3.0), lap("B", 0)] }), now)).toBe("masuk");
  });
  it("hitungSkorKasus24Jam menghindari floating-point drift dan menghitung pelapor unik", () => {
    const res = hitungSkorKasus24Jam([lap("A", 0.1), lap("A", 0.2), lap("B", 2.7)], now);
    expect(res.skor24Jam).toBe(3.0);
    expect(res.pelaporIndependen).toBe(2);
  });
});

describe("level.ts — Waspada (konfirmasi sekolah/guru/Puskesmas DAN persetujuan admin)", () => {
  it.each(["sekolah", "guru", "puskesmas"] as const)("Sinyal + konfirmasi %s + admin setuju → Waspada", (oleh) => {
    expect(hitungLevel(kasus({ ...sinyal, konfirmasi: { oleh }, disetujuAdmin: true }), now)).toBe("waspada");
  });
  it("konfirmasi tanpa persetujuan admin → tetap Sinyal", () => {
    expect(hitungLevel(kasus({ ...sinyal, konfirmasi: { oleh: "guru" } }), now)).toBe("sinyal");
  });
  it("persetujuan admin tanpa konfirmasi → tetap Sinyal", () => {
    expect(hitungLevel(kasus({ ...sinyal, disetujuAdmin: true }), now)).toBe("sinyal");
  });
});

describe("level.ts — Terkonfirmasi, Selesai, Ditolak", () => {
  const waspada = { ...sinyal, konfirmasi: { oleh: "puskesmas" as const }, disetujuAdmin: true };
  it("Waspada + hasil lab positif → Terkonfirmasi", () => {
    expect(hitungLevel(kasus({ ...waspada, hasilLab: "positif" }), now)).toBe("terkonfirmasi");
  });
  it("hasil lab negatif → Selesai (tidak terbukti)", () => {
    expect(hitungLevel(kasus({ ...waspada, hasilLab: "negatif" }), now)).toBe("selesai");
  });
  it("tindak lanjut dicatat → Selesai", () => {
    expect(hitungLevel(kasus({ ...waspada, hasilLab: "positif", tindakLanjut: true }), now)).toBe("selesai");
  });
  it("ditolak admin → Ditolak (mengalahkan level lain)", () => {
    expect(hitungLevel(kasus({ ...sinyal, ditolak: true }), now)).toBe("ditolak");
  });
});

describe("level.ts — klaster 72 jam", () => {
  const l = (dapurId: string, jam: number) => ({ dapurId, waktu: jamLalu(jam) });
  const kasusAktif = (dapurId: string, mulaiJam: number) => ({ id: `K-${dapurId}`, dapurId, mulai: jamLalu(mulaiJam) });

  it("dapur sama, selisih < 72 jam → kasus yang sama", () => {
    expect(kelompokkanKasus(l("D1", 0), [kasusAktif("D1", 71)])).toBe("K-D1");
  });
  it("dapur sama, lewat 72 jam → kasus baru", () => {
    expect(kelompokkanKasus(l("D1", 0), [kasusAktif("D1", 73)])).toBeNull();
  });
  it("dapur berbeda → kasus baru walau waktunya berdekatan", () => {
    expect(kelompokkanKasus(l("D2", 0), [kasusAktif("D1", 1)])).toBeNull();
  });
});

describe("level.ts — visibilitas publik per level (§4)", () => {
  it("Masuk: tidak tampil ke publik", () => expect(visibilitasPublik("masuk").tampil).toBe(false));
  it("Sinyal: tampil area kecamatan, TANPA nama dapur", () => {
    const v = visibilitasPublik("sinyal");
    expect(v.tampil).toBe(true);
    expect(v.namaDapur).toBe(false);
  });
  it.each(["waspada", "terkonfirmasi"] as const)("%s: nama dapur tampil", (lv) => {
    expect(visibilitasPublik(lv).namaDapur).toBe(true);
  });
  it("Ditolak: hanya statistik, tidak tampil sebagai kasus", () => expect(visibilitasPublik("ditolak").tampil).toBe(false));
});

describe("level.ts — peringatan antar-sekolah", () => {
  const sekolah = [
    { id: "S1", sppgId: "D1" }, { id: "S2", sppgId: "D1" }, { id: "S3", sppgId: "D2" },
  ];
  it("hanya sekolah yang dilayani dapur terkait yang menerima", () => {
    const ids = penerimaPeringatan({ dapurId: "D1", level: "sinyal" }, sekolah).map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(["S1", "S2"]));
    expect(ids).not.toContain("S3");
  });
  it("tidak ada peringatan sebelum level Sinyal atau bila ditolak", () => {
    expect(penerimaPeringatan({ dapurId: "D1", level: "masuk" }, sekolah)).toHaveLength(0);
    expect(penerimaPeringatan({ dapurId: "D1", level: "ditolak" }, sekolah)).toHaveLength(0);
  });
  it("jika sekolahPelaporId diberikan dan ada >1 sekolah, sekolah pelapor dikecualikan", () => {
    const ids = penerimaPeringatan({ dapurId: "D1", level: "sinyal" }, sekolah, "S1").map((x) => x.id);
    expect(ids).toEqual(["S2"]);
  });
  it("jika dapur hanya melayani 1 sekolah, sekolah tersebut tetap menerima peringatan", () => {
    const satuSekolah = [{ id: "S3", sppgId: "D2" }];
    const ids = penerimaPeringatan({ dapurId: "D2", level: "sinyal" }, satuSekolah, "S3").map((x) => x.id);
    expect(ids).toEqual(["S3"]);
  });
});

describe("level.ts — persetujuan 2 admin (§8)", () => {
  const aksiTolak = { jenis: "tolak", levelKasus: "waspada" as const };
  const aksiTutup = { jenis: "tutup", levelKasus: "terkonfirmasi" as const };
  it("tolak kasus ≥ Waspada: 1 admin → belum boleh", () => expect(bolehEksekusi(aksiTolak, ["admin1"])).toBe(false));
  it("admin yang sama dua kali → belum boleh", () => expect(bolehEksekusi(aksiTolak, ["admin1", "admin1"])).toBe(false));
  it("2 admin berbeda → boleh", () => expect(bolehEksekusi(aksiTolak, ["admin1", "admin2"])).toBe(true));
  it("tutup kasus Terkonfirmasi: 1 admin → belum; 2 berbeda → boleh", () => {
    expect(bolehEksekusi(aksiTutup, ["admin1"])).toBe(false);
    expect(bolehEksekusi(aksiTutup, ["admin1", "admin2"])).toBe(true);
  });
  it("tutup kasus Waspada & tolak kasus di bawah Waspada: 1 admin cukup", () => {
    expect(bolehEksekusi({ jenis: "tutup", levelKasus: "waspada" }, ["admin1"])).toBe(true);
    expect(bolehEksekusi({ jenis: "tolak", levelKasus: "sinyal" }, ["admin1"])).toBe(true);
  });
});

describe("level.ts — validasi transisi status", () => {
  it("menolak transisi ke status yang sama atau dari status terminal", () => {
    expect(transisiStatusValid("sinyal", "sinyal").valid).toBe(false);
    expect(transisiStatusValid("selesai", "waspada").valid).toBe(false);
    expect(transisiStatusValid("ditolak", "sinyal").valid).toBe(false);
  });
  it("menolak naik ke waspada tanpa konfirmasi dan ke terkonfirmasi tanpa lab positif", () => {
    expect(transisiStatusValid("sinyal", "waspada", { adaKonfirmasi: false }).valid).toBe(false);
    expect(transisiStatusValid("waspada", "terkonfirmasi", { adaLabPositif: false }).valid).toBe(false);
  });
  it("mengizinkan transisi bila syarat terpenuhi", () => {
    expect(transisiStatusValid("sinyal", "waspada", { adaKonfirmasi: true }).valid).toBe(true);
    expect(transisiStatusValid("waspada", "terkonfirmasi", { adaLabPositif: true }).valid).toBe(true);
  });
});

describe("level.ts — butuh keputusan tim", () => {
  it.todo("[AMBIGU] jendela 72 jam dihitung dari laporan PERTAMA kasus (tetap) atau sliding dari laporan terakhir?");
  it.todo("[AMBIGU] tepat 72 jam: masuk kasus yang sama atau baru?");
  it.todo("[AMBIGU] 'skor 24 jam': 24 jam terakhir dari sekarang, atau 24 jam dari laporan terbaru?");
  it.todo("[AMBIGU] 'pelapor independen': hanya skor > 0? Akun baru (0.5) dihitung independen? Perangkat sama beda akun?");
  it.todo("[AMBIGU] laporan porsi kurang/apresiasi (skor 0): membuat kasus 'Masuk' atau tidak sama sekali?");
  it.todo("[AMBIGU] konfirmasi+admin saat kasus masih Masuk (belum Sinyal): lompat ke Waspada atau ditolak?");
  it.todo("[AMBIGU] hasil lab positif saat kasus belum Waspada: boleh langsung Terkonfirmasi?");
  it.todo("[AMBIGU] peringatan: sekolah pelapor sendiri ikut menerima? README bilang 'sekolah lain', T&S bilang 'yang dilayani dapur'");
  it.todo("[AMBIGU] Selesai 'tidak terbukti' dibedakan dari Selesai biasa lewat field apa?");
});
