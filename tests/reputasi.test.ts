import { describe, it, expect } from "vitest";
import { hitungReputasi } from "@/lib/reputasi";

// Sumber: docs/TRUST_AND_SAFETY.md §5
// reputasi = clamp(1.0 + 0.1 × terverifikasi − 0.25 × ditolak_palsu, 0.5, 1.5)
// ASUMSI signature: hitungReputasi(riwayat: StatusLaporan[]): number
type S = "terverifikasi" | "ditolak_palsu" | "ditolak_tidak_cukup_bukti";
const arr = (n: number, s: S): S[] => Array(n).fill(s);

describe("reputasi.ts", () => {
  it("akun baru mulai dari 1.0", () => {
    expect(hitungReputasi([])).toBeCloseTo(1.0);
  });
  it("tiap laporan terverifikasi +0.1", () => {
    expect(hitungReputasi(arr(1, "terverifikasi"))).toBeCloseTo(1.1);
    expect(hitungReputasi(arr(3, "terverifikasi"))).toBeCloseTo(1.3);
  });
  it("tiap penolakan 'terindikasi palsu' -0.25", () => {
    expect(hitungReputasi(arr(1, "ditolak_palsu"))).toBeCloseTo(0.75);
  });
  it("penolakan 'tidak cukup bukti' TIDAK menurunkan reputasi", () => {
    expect(hitungReputasi(arr(5, "ditolak_tidak_cukup_bukti"))).toBeCloseTo(1.0);
  });
  it("kombinasi: 3 terverifikasi + 1 palsu = 1.05", () => {
    const r = [...arr(3, "terverifikasi"), ...arr(1, "ditolak_palsu")];
    expect(hitungReputasi(r)).toBeCloseTo(1.05);
  });
  it("batas atas: tepat 5 terverifikasi = 1.5; 10 tetap 1.5 (clamp)", () => {
    expect(hitungReputasi(arr(5, "terverifikasi"))).toBeCloseTo(1.5);
    expect(hitungReputasi(arr(10, "terverifikasi"))).toBeCloseTo(1.5);
  });
  it("batas bawah: tepat 2 palsu = 0.5; 5 tetap 0.5 (clamp)", () => {
    expect(hitungReputasi(arr(2, "ditolak_palsu"))).toBeCloseTo(0.5);
    expect(hitungReputasi(arr(5, "ditolak_palsu"))).toBeCloseTo(0.5);
  });
  it("urutan riwayat tidak memengaruhi hasil", () => {
    const a = [...arr(2, "terverifikasi"), ...arr(1, "ditolak_palsu")];
    expect(hitungReputasi(a)).toBeCloseTo(hitungReputasi([...a].reverse()));
  });

  it.todo("[AMBIGU] definisi 'laporan terverifikasi': kasus mencapai Waspada, atau laporan itu sendiri disetujui admin?");
  it.todo("[AMBIGU] apakah reputasi dihitung dari seluruh riwayat, atau ada jendela waktu? (retensi 12 bulan §11)");
});
