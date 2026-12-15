// Reputasi pelapor. Sumber: docs/TRUST_AND_SAFETY.md §5
// reputasi = clamp(1.0 + 0.1 × laporan_terverifikasi − 0.25 × laporan_ditolak_palsu, 0.5, 1.5)
//
// CATATAN: skema database (DATABASE.md) belum punya kolom untuk status verifikasi
// per laporan. Fungsi ini menerima riwayat status, sumber datanya perlu disepakati.

export type StatusLaporan = "terverifikasi" | "ditolak_palsu" | "ditolak_tidak_cukup_bukti";

export function hitungReputasi(riwayat: StatusLaporan[]): number {
  const terverifikasi = riwayat.filter((s) => s === "terverifikasi").length;
  const palsu = riwayat.filter((s) => s === "ditolak_palsu").length;
  // "tidak cukup bukti" sengaja tidak mengurangi reputasi (§5)

  const mentah = 1.0 + 0.1 * terverifikasi - 0.25 * palsu;
  const terbatas = Math.min(1.5, Math.max(0.5, mentah));
  // profiles.reputasi bertipe numeric(3,2)
  return Math.round(terbatas * 100) / 100;
}