import { describe, it, expect, vi } from "vitest";
import {
  buatKodeLacak,
  buatKodeLacakUnik,
  normalisasiKodeLacak,
  validasiKodeLacak,
} from "@/lib/kode-lacak";

// Sumber: README.md, docs/PEMBAGIAN_TUGAS_OMPICARE_7_HARI.md (Anggota 3 #6),
//         app/api/lacak/[kode]/route.ts, dan lib/server/domain-rules.ts
// Format resmi: CD-YYMM-XXXX (contoh: CD-2612-0142)

describe("kode-lacak.ts — buatKodeLacak()", () => {
  const tgl = new Date(2026, 11, 6); // Desember 2026 -> 2612

  it("menghasilkan format CD-YYMM-XXXX sesuai tanggal dan lolos validasi", () => {
    for (let i = 0; i < 50; i++) {
      const kode = buatKodeLacak(tgl);
      expect(kode).toMatch(/^CD-2612-\d{4}$/);
      expect(validasiKodeLacak(kode)).toBe(true);
    }
  });

  it("memformat bulan 1 digit dengan leading zero (Januari = 01)", () => {
    const jan = new Date(2027, 0, 15);
    expect(buatKodeLacak(jan)).toMatch(/^CD-2701-\d{4}$/);
  });

  it("tidak menghasilkan kode konstan / berurutan sederhana", () => {
    const hasil = new Set(Array.from({ length: 50 }, () => buatKodeLacak(tgl)));
    expect(hasil.size).toBeGreaterThan(40);
  });
});

describe("kode-lacak.ts — buatKodeLacakUnik() penanganan benturan", () => {
  it("langsung mengembalikan kandidat pertama jika belum dipakai", async () => {
    const kode = await buatKodeLacakUnik(() => false, {
      generator: () => "CD-2612-0142",
    });
    expect(kode).toBe("CD-2612-0142");
  });

  it("mengulang generasi bila terjadi benturan hingga dapat kode unik", async () => {
    const terpakai = new Set(["CD-2612-0001", "CD-2612-0002"]);
    const kandidat = ["CD-2612-0001", "CD-2612-0002", "CD-2612-0003"];
    let idx = 0;
    const cek = vi.fn(async (k: string) => terpakai.has(k));

    const kode = await buatKodeLacakUnik(cek, {
      generator: () => kandidat[idx++],
      maksPercobaan: 5,
    });

    expect(kode).toBe("CD-2612-0003");
    expect(cek).toHaveBeenCalledTimes(3);
  });

  it("melempar error jika semua percobaan tetap bentrok", async () => {
    await expect(
      buatKodeLacakUnik(() => true, {
        generator: () => "CD-2612-9999",
        maksPercobaan: 3,
      })
    ).rejects.toThrow(/3 percobaan/);
  });
});

describe("kode-lacak.ts — normalisasiKodeLacak()", () => {
  it("trim spasi dan ubah huruf kecil ke huruf besar", () => {
    expect(normalisasiKodeLacak("  cd-2612-0142  ")).toBe("CD-2612-0142");
  });

  it("menerima input tanpa tanda hubung", () => {
    expect(normalisasiKodeLacak("cd26120142")).toBe("CD-2612-0142");
  });

  it("menerima pemisah spasi atau tanda hubung berlebih", () => {
    expect(normalisasiKodeLacak("cd 2612 0142")).toBe("CD-2612-0142");
    expect(normalisasiKodeLacak("CD--2612--0142")).toBe("CD-2612-0142");
  });

  it("input kosong atau hanya spasi → string kosong", () => {
    expect(normalisasiKodeLacak("")).toBe("");
    expect(normalisasiKodeLacak("   ")).toBe("");
  });

  it("input tidak sesuai panjang tidak dipaksa jadi kode valid", () => {
    expect(validasiKodeLacak(normalisasiKodeLacak("cd-2612-12"))).toBe(false);
  });

  it("normalisasi + validasi menerima variasi ketikan user yang benar", () => {
    expect(validasiKodeLacak(normalisasiKodeLacak("  cd 2612 0142 "))).toBe(true);
  });
});

describe("kode-lacak.ts — validasiKodeLacak()", () => {
  it("menerima format resmi numerik maupun alfanumerik (sesuai GET /api/lacak/[kode])", () => {
    expect(validasiKodeLacak("CD-2612-0142")).toBe(true);
    expect(validasiKodeLacak("CD-2601-0000")).toBe(true);
    expect(validasiKodeLacak("CD-2612-A7K9")).toBe(true);
  });

  it.each([
    ["string kosong", ""],
    ["hanya spasi", "   "],
    ["prefix salah", "OMP-2612-0142"],
    ["tanpa prefix", "2612-0142"],
    ["bulan 00 tidak valid", "CD-2600-0142"],
    ["bulan 13 tidak valid", "CD-2613-0142"],
    ["segmen YYMM bukan angka", "CD-26AB-0142"],
    ["terlalu pendek", "CD-2612-014"],
    ["terlalu panjang", "CD-2612-01425"],
    ["tanpa strip (belum dinormalisasi)", "CD26120142"],
    ["huruf kecil (belum dinormalisasi)", "cd-2612-0142"],
    ["spasi di tepi", " CD-2612-0142 "],
    ["karakter simbol / potensi injeksi", "CD-2612-01'2"],
    ["newline di akhir", "CD-2612-0142\n"],
  ])("menolak input tidak valid: %s", (_label, input) => {
    expect(validasiKodeLacak(input)).toBe(false);
  });
});

describe("kode-lacak.ts — butuh keputusan tim", () => {
  it.todo("[AMBIGU] akhiran 4 digit (10.000 kombinasi/bulan) rawan brute-force/tebakan; apakah tetap 4 digit atau alfanumerik aman (31^4 = 923.521)?");
  it.todo("[AMBIGU] prefix 'CD-' berasal dari nama lama CekDapur; tetap 'CD-' atau diubah ke 'OC-'/'OMP-' agar konsisten dengan OmpiCare?");
  it.todo("[AMBIGU] apakah endpoint /api/lacak/[kode] sebaiknya memakai normalisasiKodeLacak agar input tanpa strip tetap ditemukan?");
});
