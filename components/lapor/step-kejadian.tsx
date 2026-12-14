"use client";

import { useId } from "react";
import { HeartHandshake, Siren, TriangleAlert, UtensilsCrossed } from "lucide-react";
import type { KategoriLaporan } from "@/lib/supabase/types";
import { cn } from "@/lib/cn";
import { Chip, NumberStepper } from "@/components/ui";
import {
  DAFTAR_GEJALA,
  GRUP_KATEGORI,
  KATEGORI_APRESIASI,
  tentukanTingkat,
  type HariMakan,
} from "./lapor-types";

export type StepKejadianErrors = Partial<Record<"kategori" | "gejala" | "waktu", string>>;

type StepKejadianProps = {
  kategori: KategoriLaporan[];
  gejala: string[];
  jumlahTerdampak: number;
  hariMakan: HariMakan;
  jamMakan: string;
  errors: StepKejadianErrors;
  onKategori: (kategori: KategoriLaporan[]) => void;
  onGejala: (gejala: string[]) => void;
  onJumlahTerdampak: (n: number) => void;
  onHariMakan: (hari: HariMakan) => void;
  onJamMakan: (jam: string) => void;
};

const GRUP_ICON = {
  darurat: Siren,
  kualitas: UtensilsCrossed,
  apresiasi: HeartHandshake,
};

const GRUP_HEADING_COLOR = {
  danger: "text-danger",
  warning: "text-warning",
  primary: "text-primary",
};

export function StepKejadian({
  kategori,
  gejala,
  jumlahTerdampak,
  hariMakan,
  jamMakan,
  errors,
  onKategori,
  onGejala,
  onJumlahTerdampak,
  onHariMakan,
  onJamMakan,
}: StepKejadianProps) {
  const jamId = useId();
  const jumlahId = useId();
  const tingkat = tentukanTingkat(kategori);
  const adaGejala = kategori.includes("gejala");

  function toggleKategori(value: KategoriLaporan) {
    const isApresiasi = KATEGORI_APRESIASI.includes(value);
    if (kategori.includes(value)) {
      onKategori(kategori.filter((k) => k !== value));
      if (value === "gejala") onGejala([]);
      return;
    }
    // Apresiasi tidak bisa dicampur dengan keluhan (sesuai validasi server)
    const sisa = kategori.filter((k) =>
      isApresiasi ? KATEGORI_APRESIASI.includes(k) : !KATEGORI_APRESIASI.includes(k),
    );
    onKategori([...sisa, value]);
  }

  function toggleGejala(value: string) {
    onGejala(gejala.includes(value) ? gejala.filter((g) => g !== value) : [...gejala, value]);
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-h2 font-bold">Apa yang terjadi?</h2>
        <p className="text-label text-ink-muted">
          Pilih satu atau lebih yang sesuai. Keluhan dan apresiasi dikirim terpisah.
        </p>
      </div>

      <fieldset className="space-y-5" aria-describedby={errors.kategori ? "err-kategori" : undefined}>
        <legend className="sr-only">Kategori kejadian</legend>
        {GRUP_KATEGORI.map((grup) => {
          const Icon = GRUP_ICON[grup.tingkat];
          return (
            <div key={grup.tingkat} className="space-y-2.5">
              <div>
                <p
                  className={cn(
                    "inline-flex items-center gap-1.5 text-label font-semibold",
                    GRUP_HEADING_COLOR[grup.tone],
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {grup.judul}
                </p>
                <p className="text-caption text-ink-muted">{grup.deskripsi}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {grup.items.map((item) => (
                  <Chip
                    key={item.value}
                    tone={grup.tone}
                    selected={kategori.includes(item.value)}
                    onClick={() => toggleKategori(item.value)}
                  >
                    {item.label}
                  </Chip>
                ))}
              </div>
            </div>
          );
        })}
        {errors.kategori && (
          <p id="err-kategori" role="alert" className="text-caption font-medium text-danger">
            {errors.kategori}
          </p>
        )}
      </fieldset>

      {adaGejala && (
        <div className="space-y-5 rounded-2xl border border-danger/30 bg-surface p-4 md:p-5">
          {/* Banner darurat medis: informatif, TIDAK menghalangi pengiriman */}
          <div
            role="note"
            className="flex items-start gap-3 rounded-xl bg-danger-soft p-3.5 text-label text-danger"
          >
            <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <p>
              <span className="font-semibold">Segera bawa ke Puskesmas/IGD terdekat.</span> Laporan
              ini tidak menggantikan pertolongan medis.
            </p>
          </div>

          <fieldset
            className="space-y-2.5"
            aria-describedby={errors.gejala ? "err-gejala" : undefined}
          >
            <legend className="text-label font-medium text-ink">
              Gejala yang dialami <span className="text-danger" aria-hidden="true">*</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {DAFTAR_GEJALA.map((g) => (
                <Chip
                  key={g.value}
                  tone="danger"
                  selected={gejala.includes(g.value)}
                  onClick={() => toggleGejala(g.value)}
                >
                  {g.label}
                </Chip>
              ))}
            </div>
            {errors.gejala && (
              <p id="err-gejala" role="alert" className="text-caption font-medium text-danger">
                {errors.gejala}
              </p>
            )}
          </fieldset>

          <div className="space-y-1.5">
            <label htmlFor={jumlahId} className="block text-label font-medium text-ink">
              Perkiraan jumlah anak terdampak
            </label>
            <NumberStepper
              id={jumlahId}
              label="Jumlah anak terdampak"
              value={jumlahTerdampak}
              onChange={onJumlahTerdampak}
              min={1}
              max={2000}
            />
          </div>
        </div>
      )}

      {tingkat && tingkat !== "apresiasi" && (
        <fieldset className="space-y-2.5" aria-describedby={errors.waktu ? "err-waktu" : undefined}>
          <legend className="text-label font-medium text-ink">Perkiraan jam makan</legend>
          <div className="flex flex-wrap items-center gap-2">
            <Chip selected={hariMakan === "hari_ini"} onClick={() => onHariMakan("hari_ini")}>
              Hari ini
            </Chip>
            <Chip selected={hariMakan === "kemarin"} onClick={() => onHariMakan("kemarin")}>
              Kemarin
            </Chip>
            <label htmlFor={jamId} className="sr-only">
              Jam makan
            </label>
            <input
              id={jamId}
              type="time"
              value={jamMakan}
              onChange={(e) => onJamMakan(e.target.value)}
              aria-invalid={errors.waktu ? true : undefined}
              className={cn(
                "h-11 rounded-xl border bg-surface px-3.5 text-body text-ink tabular-nums",
                "focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30",
                errors.waktu ? "border-danger" : "border-line",
              )}
            />
          </div>
          <p className="text-caption text-ink-muted">
            Laporan bisa dikirim maksimal 48 jam setelah kejadian.
          </p>
          {errors.waktu && (
            <p id="err-waktu" role="alert" className="text-caption font-medium text-danger">
              {errors.waktu}
            </p>
          )}
        </fieldset>
      )}
    </div>
  );
}
