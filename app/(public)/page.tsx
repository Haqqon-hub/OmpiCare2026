import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, MapIcon, Plus, ShieldCheck } from "lucide-react";
import { getBerandaData } from "@/lib/server/beranda-data";
import {
  AksesDitolakBanner,
  BentoStats,
  CekDapurSearch,
  SppgDirectory,
} from "@/components/beranda";
import { KasusFeed } from "@/components/kasus";
import { MapView } from "@/components/map";
import { SimulationLabel, buttonVariants } from "@/components/ui";

export const revalidate = 60;

export default async function HomePage() {
  const data = await getBerandaData();
  const status = data.bento.status_hari_ini;

  const statusParts: string[] = [];
  if (status.terkonfirmasi > 0) statusParts.push(`${status.terkonfirmasi} terkonfirmasi lab`);
  if (status.waspada > 0) statusParts.push(`${status.waspada} dapur waspada`);
  if (status.sinyal > 0) statusParts.push(`${status.sinyal} area sedang dicek`);
  statusParts.push(`${status.aman} aman`);

  return (
    <main className="mx-auto w-full max-w-page space-y-12 px-4 py-8 md:space-y-16 md:px-6 md:py-12">
      {/* Pemberitahuan redirect middleware ?error=akses_ditolak */}
      <Suspense fallback={null}>
        <AksesDitolakBanner />
      </Suspense>

      {/* 1. Hero & Quick Action (DESIGN.md §4.1) */}
      <section
        aria-labelledby="heading-hero"
        className="rounded-2xl border border-line bg-surface p-6 shadow-card md:p-10"
      >
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-caption font-medium text-primary">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Pemantauan Keamanan Pangan MBG
              </span>
              <SimulationLabel>{data.label_sumber}</SimulationLabel>
            </div>

            <h1
              id="heading-hero"
              className="text-h1 font-bold tracking-tight text-ink md:text-h1-lg"
            >
              Pastikan makanan anak kita aman.
            </h1>

            <p className="max-w-xl text-body text-ink-muted">
              Pantau kondisi dapur SPPG di kotamu, cek status dapur sekolahmu, atau laporkan
              kejadian setelah makan MBG kurang dari 1 menit.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/lapor"
                className={buttonVariants({ variant: "cta", size: "lg" })}
              >
                <Plus className="size-5" aria-hidden="true" />
                Lapor Sekarang
              </Link>
              <Link
                href="/lacak"
                className={buttonVariants({ variant: "secondary", size: "lg" })}
              >
                Lacak laporanmu
              </Link>
            </div>

            <p className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-line bg-canvas px-3.5 py-2 text-label text-ink">
              <span className="inline-block size-2 rounded-full bg-primary-accent" aria-hidden="true" />
              <span className="font-medium">Hari ini:</span>
              <span className="text-ink-muted">{statusParts.join(" · ")}</span>
            </p>
          </div>

          <div className="lg:col-span-6 lg:pt-2">
            <div className="rounded-2xl border border-line bg-canvas p-5 md:p-6">
              <CekDapurSearch initialSekolah={data.sekolah_awal} />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Bento Grid Statistik Transparansi (DESIGN.md §4.2) */}
      <BentoStats stats={data.bento} labelSumber={data.label_sumber} />

      {/* 3. Peta Pemantauan Mini (DESIGN.md §4.3) */}
      <section aria-labelledby="heading-peta" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h2 id="heading-peta" className="text-h2 font-bold">
              Peta Pemantauan Dapur
            </h2>
            <p className="text-label text-ink-muted">
              Level sedang dicek hanya tampil sebagai area kecamatan tanpa nama dapur sampai
              laporan terverifikasi.
            </p>
          </div>

          <Link
            href="/peta"
            className={buttonVariants({ variant: "secondary" })}
          >
            <MapIcon className="size-4" aria-hidden="true" />
            Buka peta penuh
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <MapView markers={data.markers} />
      </section>

      {/* 4. Feed Kasus Publik (DESIGN.md §4.5) */}
      <KasusFeed kasusList={data.kasus} apresiasiList={data.bento.apresiasi_terbaru} />

      {/* 5. Direktori Dapur SPPG (DESIGN.md §4.6) */}
      <SppgDirectory items={data.sppg_direktori} labelSumber={data.label_sumber} />
    </main>
  );
}
