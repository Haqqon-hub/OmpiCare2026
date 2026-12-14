"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, CircleCheck, Copy, Search } from "lucide-react";
import { Button, Card, SimulationLabel, buttonVariants } from "@/components/ui";

type SuksesViewProps = {
  kode: string;
  tingkat?: string;
  isSimulasi?: boolean;
};

export function SuksesView({ kode, tingkat, isSimulasi }: SuksesViewProps) {
  const [tersalin, setTersalin] = useState(false);

  useEffect(() => {
    if (!tersalin) return;
    const t = setTimeout(() => setTersalin(false), 2500);
    return () => clearTimeout(t);
  }, [tersalin]);

  async function salinKode() {
    try {
      await navigator.clipboard.writeText(kode);
      setTersalin(true);
    } catch {
      // Fallback bila Clipboard API diblokir
      const el = document.createElement("textarea");
      el.value = kode;
      el.setAttribute("readonly", "");
      el.style.position = "absolute";
      el.style.left = "-9999px";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setTersalin(true);
    }
  }

  const isApresiasi = tingkat === "apresiasi";

  return (
    <Card className="space-y-6 text-center">
      <div className="flex flex-col items-center gap-3">
        <span className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">
          <CircleCheck className="size-8" aria-hidden="true" />
        </span>
        {isSimulasi && <SimulationLabel>Mode simulasi OmpiCare</SimulationLabel>}
        <h1 className="text-h2 font-bold text-ink">
          {isApresiasi ? "Terima kasih atas apresiasimu!" : "Laporanmu berhasil dikirim"}
        </h1>
        <p className="max-w-md text-body text-ink-muted">
          {isApresiasi
            ? "Catatan positifmu membantu menjaga semangat dapur dan menambah skor kepercayaan SPPG."
            : "Laporanmu sudah tercatat di sistem. Tim pengawas meninjau laporan secara berjenjang sambil menjaga kerahasiaan identitasmu."}
        </p>
      </div>

      {/* Kotak kode lacak besar (DESIGN.md §4.4) */}
      <div className="space-y-3 rounded-2xl border border-line bg-canvas p-5">
        <p className="text-caption font-medium uppercase tracking-wider text-ink-muted">
          Kode lacak laporan
        </p>
        <p className="font-heading text-stat font-bold tracking-wider text-ink tabular-nums select-all">
          {kode}
        </p>
        <div className="flex justify-center">
          <Button variant="secondary" onClick={salinKode}>
            {tersalin ? (
              <>
                <Check className="size-4 text-primary" aria-hidden="true" />
                Kode tersalin
              </>
            ) : (
              <>
                <Copy className="size-4" aria-hidden="true" />
                Salin kode
              </>
            )}
          </Button>
        </div>
        <p className="text-label font-medium text-ink">
          Simpan kode ini untuk melacak laporanmu.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link
          href={`/lacak/${encodeURIComponent(kode)}`}
          className={buttonVariants({ variant: "primary", size: "lg" })}
        >
          <Search className="size-4" aria-hidden="true" />
          Lacak laporan ini
        </Link>
        <Link href="/" className={buttonVariants({ variant: "secondary", size: "lg" })}>
          Kembali ke beranda
        </Link>
      </div>

      <div>
        <Link href="/lapor" className={buttonVariants({ variant: "ghost" })}>
          Kirim laporan lain
        </Link>
      </div>
    </Card>
  );
}
