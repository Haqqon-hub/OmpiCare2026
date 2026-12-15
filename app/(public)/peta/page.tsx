import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getPetaData } from "@/lib/server/peta-data";
import { PetaExplorer } from "@/components/map";
import { SimulationLabel, buttonVariants } from "@/components/ui";

export const metadata: Metadata = {
  title: "Peta Pemantauan",
  description:
    "Peta pemantauan status keamanan pangan dapur SPPG program Makan Bergizi Gratis.",
};

export const revalidate = 60;

export default async function PetaPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string; kecamatan?: string }>;
}) {
  const [{ level, kecamatan }, data] = await Promise.all([
    searchParams,
    getPetaData(),
  ]);

  return (
    <main className="mx-auto w-full max-w-page space-y-6 px-4 py-8 md:px-6 md:py-10">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <SimulationLabel>{data.label_data}</SimulationLabel>
          <h1 className="text-h1 font-bold tracking-tight text-ink">
            Peta Pemantauan Dapur MBG
          </h1>
          <p className="max-w-2xl text-body text-ink-muted">
            Pantau status dapur SPPG secara terbuka. Area berstatus sedang dicek hanya tampil
            di tingkat kecamatan tanpa nama dapur sampai terverifikasi.
          </p>
        </div>

        <Link
          href="/lapor"
          className={buttonVariants({ variant: "cta", size: "lg" })}
        >
          <Plus className="size-5" aria-hidden="true" />
          Lapor Sekarang
        </Link>
      </header>

      <PetaExplorer
        data={data}
        initialLevel={level}
        initialKecamatan={kecamatan}
      />
    </main>
  );
}
