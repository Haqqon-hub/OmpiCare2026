import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  FlaskConical,
  HeartHandshake,
  Lock,
  Radar,
  TriangleAlert,
} from "lucide-react";
import { CONTOH_KODE_SIMULASI } from "@/lib/server/lacak-data";
import { LacakSearchForm } from "@/components/lacak";
import { Badge, Card, SimulationLabel } from "@/components/ui";

export const metadata: Metadata = {
  title: "Lacak Laporan",
  description:
    "Pantau perkembangan status laporan keamanan pangan MBG menggunakan kode lacak.",
};

const CONTOH_ICON = {
  warning: TriangleAlert,
  danger: FlaskConical,
  signal: Radar,
  primary: HeartHandshake,
};

export default function LacakPage() {
  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8 md:px-6 md:py-12">
      <header className="space-y-2">
        <SimulationLabel>Data simulasi OmpiCare</SimulationLabel>
        <h1 className="text-h1 font-bold tracking-tight text-ink">
          Lacak Laporan
        </h1>
        <p className="text-body text-ink-muted">
          Masukkan kode lacak untuk melihat status verifikasi, tanggapan dapur, dan
          hasil pemeriksaan laboratorium.
        </p>
      </header>

      <Card className="space-y-4">
        <LacakSearchForm />

        <div className="flex items-start gap-2.5 rounded-xl border border-line bg-canvas p-3.5 text-caption text-ink-muted">
          <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <p>
            Halaman pelacakan tidak menampilkan identitas pelapor. Nama dapur hanya
            tampil setelah laporan mencapai level Waspada.
          </p>
        </div>
      </Card>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h2 className="font-heading text-h3 font-semibold text-ink">
              Contoh kode simulasi
            </h2>
            <p className="text-caption text-ink-muted">
              Coba klik salah satu kode berikut untuk melihat alur status yang berbeda.
            </p>
          </div>
          <SimulationLabel />
        </div>

        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {CONTOH_KODE_SIMULASI.map((item) => {
            const Icon = CONTOH_ICON[item.tone];
            return (
              <li key={item.kode}>
                <Link
                  href={`/lacak/${encodeURIComponent(item.kode)}`}
                  className="flex min-h-14 flex-col justify-between gap-2 rounded-xl border border-line bg-canvas p-3.5 transition-colors hover:border-primary/40 hover:bg-primary-soft/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-label font-bold tracking-wider text-ink tabular-nums">
                      {item.kode}
                    </span>
                    <Badge tone={item.tone} icon={Icon}>
                      {item.label_status}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-caption text-ink-muted">
                    <span className="truncate">{item.ringkasan}</span>
                    <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
    </main>
  );
}
