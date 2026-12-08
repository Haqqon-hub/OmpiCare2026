import { describe, it, expect } from "vitest";
import { evaluasiStatusSlhs, hitungTrustScore, labelTrust, type KasusTrust, type StatusSlhsTrust } from "@/lib/trust";

// Sumber: docs/TRUST_AND_SAFETY.md §9 (skor 0–100)
// SLHS 40 + insiden 90 hari 30 + responsivitas 20 + apresiasi 30 hari 10
const ideal = {
  slhs: "aktif" as StatusSlhsTrust,
  kasus90Hari: [] as KasusTrust[],
  rataJamHakJawab: null as number | null,
  apresiasi30Hari: 0,
};
const skor = (o: Partial<typeof ideal> = {}) => hitungTrustScore({ ...ideal, ...o });

describe("trust.ts — komponen SLHS (40)", () => {
  it("aktif = 40", () => expect(skor({ slhs: "aktif" })).toBe(40 + 30 + 20 + 0));
  it("berakhir < 30 hari = 25", () => expect(skor({ slhs: "segera_berakhir" })).toBe(25 + 30 + 20));
  it("tidak ada / kedaluwarsa = 0", () => {
    expect(skor({ slhs: "tidak_ada_atau_kedaluwarsa" })).toBe(0 + 30 + 20);
    expect(skor({ slhs: "tidak_ada" })).toBe(50);
    expect(skor({ slhs: "kedaluwarsa" })).toBe(50);
  });
});

describe("trust.ts — evaluasiStatusSlhs dinamis dari tanggal berlaku", () => {
  const now = new Date("2026-12-08T12:00:00Z");
  const tambahHari = (hari: number) => new Date(now.getTime() + hari * 24 * 3600_000);

  it("tanggal berlaku sudah lewat → kedaluwarsa", () => {
    expect(evaluasiStatusSlhs("aktif", tambahHari(-1), now)).toBe("kedaluwarsa");
  });
  it("tanggal berlaku < 30 hari & status aktif → segera_berakhir", () => {
    expect(evaluasiStatusSlhs("aktif", tambahHari(10), now)).toBe("segera_berakhir");
  });
  it("tanggal berlaku ≥ 30 hari → tetap aktif", () => {
    expect(evaluasiStatusSlhs("aktif", tambahHari(45), now)).toBe("aktif");
  });
  it("tidak mengubah status jika berlakuSampai null", () => {
    expect(evaluasiStatusSlhs("tidak_ada", null, now)).toBe("tidak_ada");
  });
});

describe("trust.ts — riwayat insiden 90 hari (30)", () => {
  it("tanpa kasus = 30", () => expect(skor()).toBe(90));
  it("1 kasus Waspada = -10", () => expect(skor({ kasus90Hari: [{ level: "waspada" }] })).toBe(80));
  it("1 kasus Terkonfirmasi = -20", () => expect(skor({ kasus90Hari: [{ level: "terkonfirmasi" }] })).toBe(70));
  it("1 Waspada + 1 Terkonfirmasi = 0 (tepat nol)", () => {
    expect(skor({ kasus90Hari: [{ level: "waspada" }, { level: "terkonfirmasi" }] })).toBe(60);
  });
  it("tidak negatif: 3 Terkonfirmasi tetap komponen 0", () => {
    const k: KasusTrust[] = Array(3).fill({ level: "terkonfirmasi" });
    expect(skor({ kasus90Hari: k })).toBe(60);
  });
  it("kasus 'Selesai — tidak terbukti' TIDAK mengurangi skor", () => {
    expect(skor({ kasus90Hari: [{ level: "waspada", tidakTerbukti: true }] })).toBe(90);
    expect(skor({ kasus90Hari: [{ level: "selesai", hasilAkhir: "tidak_terbukti" }] })).toBe(90);
  });
  it("kasus 'Selesai — terbukti' mengurangi 20; Masuk/Sinyal/Ditolak tidak mengurangi skor", () => {
    expect(skor({ kasus90Hari: [{ level: "selesai", hasilAkhir: "terbukti" }] })).toBe(70);
    expect(
      skor({
        kasus90Hari: [
          { level: "masuk" },
          { level: "sinyal" },
          { level: "ditolak" },
        ],
      })
    ).toBe(90);
  });
});

describe("trust.ts — responsivitas hak jawab (20)", () => {
  it("< 24 jam = 20", () => expect(skor({ rataJamHakJawab: 12 })).toBe(90));
  it("< 72 jam = 10", () => expect(skor({ rataJamHakJawab: 48 })).toBe(80));
  it("lainnya = 0", () => expect(skor({ rataJamHakJawab: 100 })).toBe(70));
  it("tanpa kasus (null) = 20", () => expect(skor({ rataJamHakJawab: null })).toBe(90));
});

describe("trust.ts — apresiasi 30 hari (10)", () => {
  it("min(10, apresiasi ÷ 2)", () => {
    expect(skor({ apresiasi30Hari: 0 })).toBe(90);
    expect(skor({ apresiasi30Hari: 5 })).toBe(92.5);
    expect(skor({ apresiasi30Hari: 20 })).toBe(100);
    expect(skor({ apresiasi30Hari: 30 })).toBe(100); // dibatasi 10
  });
});

describe("trust.ts — label", () => {
  it("≥ 80 Baik", () => { expect(labelTrust(80)).toBe("Baik"); expect(labelTrust(100)).toBe("Baik"); });
  it("60–79 Cukup", () => { expect(labelTrust(79)).toBe("Cukup"); expect(labelTrust(60)).toBe("Cukup"); });
  it("< 60 Perlu perhatian", () => { expect(labelTrust(59)).toBe("Perlu perhatian"); expect(labelTrust(0)).toBe("Perlu perhatian"); });
  it("skor selalu dalam rentang 0–100", () => {
    const s = skor({ slhs: "tidak_ada_atau_kedaluwarsa", kasus90Hari: Array(5).fill({ level: "terkonfirmasi" }), rataJamHakJawab: 200 });
    expect(s).toBeGreaterThanOrEqual(0);
    expect(skor({ apresiasi30Hari: 999 })).toBeLessThanOrEqual(100);
  });
});

describe("trust.ts — butuh keputusan tim", () => {
  it.todo("[AMBIGU] SLHS berakhir tepat 30 hari: 'berakhir < 30 hari' berarti 30 hari = aktif (40)?");
  it.todo("[AMBIGU] hak jawab tepat 24 jam / 72 jam: '< 24' berarti 24 jam = 10 poin?");
  it.todo("[AMBIGU] kasus Terkonfirmasi sudah pernah Waspada: dihitung -20 saja, atau -10 + -20 = -30?");
  it.todo("[AMBIGU] skor desimal (mis. 79.5): masuk Cukup atau Baik? Tabel hanya '60–79'");
  it.todo("[AMBIGU] kasus Ditolak/Masuk/Sinyal tidak dihitung ke komponen insiden? (tabel hanya menyebut Waspada & Terkonfirmasi)");
});
