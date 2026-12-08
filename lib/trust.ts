// Skor kepercayaan dapur SPPG (0–100) dan evaluasi status SLHS.
// Sumber aturan: docs/TRUST_AND_SAFETY.md §9. Tipe mengikuti lib/supabase/types.ts.

import type { LevelKasus, SlhsStatus } from "@/lib/supabase/types";

export type StatusSlhsTrust = SlhsStatus | "tidak_ada_atau_kedaluwarsa";
export type LabelTrust = "Baik" | "Cukup" | "Perlu perhatian";

export interface KasusTrust {
  level: LevelKasus;
  tidakTerbukti?: boolean;
  hasilAkhir?: "terbukti" | "tidak_terbukti" | "perbaikan_selesai" | null;
}

export interface InputTrustScore {
  slhs: StatusSlhsTrust;
  kasus90Hari: KasusTrust[];
  rataJamHakJawab: number | null;
  apresiasi30Hari: number;
}

const HARI_MS = 24 * 3600_000;

export function evaluasiStatusSlhs(
  status: SlhsStatus,
  berlakuSampai: string | Date | null,
  now: Date = new Date()
): SlhsStatus {
  if (!berlakuSampai) return status;
  const tanggal =
    berlakuSampai instanceof Date ? berlakuSampai : new Date(berlakuSampai);
  if (Number.isNaN(tanggal.getTime())) return status;

  const sisaHari = (tanggal.getTime() - now.getTime()) / HARI_MS;
  if (sisaHari < 0) return "kedaluwarsa";
  if (sisaHari < 30 && status === "aktif") return "segera_berakhir";
  return status;
}

export function labelTrust(skor: number): LabelTrust {
  if (skor >= 80) return "Baik";
  if (skor >= 60) return "Cukup";
  return "Perlu perhatian";
}

export function hitungTrustScore(input: InputTrustScore): number {
  const komponenSlhs =
    input.slhs === "aktif" ? 40 : input.slhs === "segera_berakhir" ? 25 : 0;

  let komponenInsiden = 30;
  for (const kasus of input.kasus90Hari) {
    if (kasus.tidakTerbukti || kasus.hasilAkhir === "tidak_terbukti") {
      continue;
    }
    if (
      kasus.level === "masuk" ||
      kasus.level === "sinyal" ||
      kasus.level === "ditolak"
    ) {
      continue;
    }

    if (
      kasus.level === "terkonfirmasi" ||
      kasus.hasilAkhir === "terbukti"
    ) {
      komponenInsiden -= 20;
    } else if (kasus.level === "waspada") {
      komponenInsiden -= 10;
    }
  }
  komponenInsiden = Math.max(0, komponenInsiden);

  const jam = input.rataJamHakJawab;
  const komponenRespons =
    jam === null || jam < 24 ? 20 : jam < 72 ? 10 : 0;

  const komponenApresiasi = Math.min(10, Math.max(0, input.apresiasi30Hari) / 2);

  return Math.min(
    100,
    Math.max(0, komponenSlhs + komponenInsiden + komponenRespons + komponenApresiasi)
  );
}
