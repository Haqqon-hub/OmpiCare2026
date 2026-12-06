// Skor laporan dan deteksi duplikat.
// Sumber aturan: docs/TRUST_AND_SAFETY.md §2 dan §3. Tipe mengikuti enum di docs/DATABASE.md.
//
// skor = bobot_peran × faktor_tingkat × faktor_reputasi × faktor_bukti × faktor_independensi

export type PeranPelapor = "publik" | "siswa" | "guru" | "sekolah" | "puskesmas";
export type Tingkat = "darurat" | "kualitas" | "apresiasi";
export type Kategori =
  | "gejala" | "basi" | "benda_asing" | "kotor"
  | "porsi_kurang" | "menu_enak" | "dapur_bersih";

export type InputSkor = {
  peran: PeranPelapor;
  tingkat: Tingkat;
  kategori: Kategori[];
  reputasi: number; // 0.5 – 1.5, dari profiles.reputasi
  foto?: { lolosModerasi: boolean; umurJam: number };
  buktiMedis: boolean;
  umurAkunHari: number;
  jarakKm?: number; // undefined = lokasi tidak diizinkan
  duplikat: boolean;
};

export type LaporanRiwayat = {
  akunId: string;
  dapurId: string;
  deviceHash?: string | null;
  ipHash?: string | null;
  waktu: Date;
};

const BOBOT_PERAN: Record<PeranPelapor, number> = {
  publik: 1, siswa: 1, guru: 3, sekolah: 3, puskesmas: 5,
};

const JAM = 3600_000;

// laporan.skor di database bertipe numeric(5,2), jadi dibulatkan 2 desimal di sini
// supaya angka di aplikasi sama dengan yang tersimpan.
const bulatkan2 = (x: number) => Math.round(x * 100) / 100;

// ASUMSI: tingkat_t di database tidak punya "porsi_kurang" (hanya darurat/kualitas/apresiasi),
// jadi "porsi kurang" dikenali dari kategori. Faktor 0 jika apresiasi, atau jika SEMUA
// kategori laporan hanya "porsi_kurang". Perlu dikonfirmasi tim.
function faktorTingkat(tingkat: Tingkat, kategori: Kategori[]): number {
  if (tingkat === "apresiasi") return 0;
  if (kategori.length > 0 && kategori.every((k) => k === "porsi_kurang")) return 0;
  return tingkat === "darurat" ? 1.0 : 0.5;
}

function faktorBukti(foto: InputSkor["foto"], buktiMedis: boolean): number {
  let f = 1.0;
  if (foto && foto.lolosModerasi && foto.umurJam <= 48) f += 0.25;
  if (buktiMedis) f += 0.5;
  return Math.min(f, 1.75);
}

function faktorIndependensi(umurAkunHari: number, jarakKm?: number): number {
  let f = 1.0;
  if (umurAkunHari < 7) f *= 0.5;
  if (jarakKm !== undefined && jarakKm > 10) f *= 0.5;
  return f;
}

export function hitungSkorLaporan(i: InputSkor): number {
  if (i.duplikat) return 0;
  const skor =
    BOBOT_PERAN[i.peran] *
    faktorTingkat(i.tingkat, i.kategori) *
    i.reputasi *
    faktorBukti(i.foto, i.buktiMedis) *
    faktorIndependensi(i.umurAkunHari, i.jarakKm);
  return bulatkan2(skor);
}

// Duplikat jika (untuk dapur yang sama dan laporan lama yang LEBIH DULU):
//  - akun yang sama dalam 24 jam terakhir, atau
//  - device_hash atau ip_hash yang sama dalam 1 jam terakhir.
// Batas persis (tepat 24 jam / 1 jam) dihitung ikut duplikat. Perlu dikonfirmasi tim.
export function isDuplikat(baru: LaporanRiwayat, riwayat: LaporanRiwayat[]): boolean {
  return riwayat.some((lama) => {
    if (lama.dapurId !== baru.dapurId) return false;
    const selisih = baru.waktu.getTime() - lama.waktu.getTime();
    if (selisih < 0) return false;

    const akunSama = lama.akunId === baru.akunId && selisih <= 24 * JAM;
    // hash kosong tidak boleh dianggap "sama"
    const deviceSama = !!baru.deviceHash && lama.deviceHash === baru.deviceHash;
    const ipSama = !!baru.ipHash && lama.ipHash === baru.ipHash;
    return akunSama || ((deviceSama || ipSama) && selisih <= 1 * JAM);
  });
}