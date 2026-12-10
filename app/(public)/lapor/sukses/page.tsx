import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isBackendTersedia } from "@/lib/server/lapor-data";
import { SuksesView } from "@/components/lapor";

export const metadata: Metadata = {
  title: "Laporan Terkirim",
  robots: { index: false },
};

export const dynamic = "force-dynamic";

export default async function LaporSuksesPage({
  searchParams,
}: {
  searchParams: Promise<{ kode?: string; tingkat?: string; simulasi?: string }>;
}) {
  const { kode, tingkat, simulasi } = await searchParams;
  if (!kode || !kode.trim()) {
    redirect("/lapor");
  }

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10 md:px-6 md:py-16">
      <SuksesView
        kode={kode.trim()}
        tingkat={tingkat}
        isSimulasi={simulasi === "1" || !isBackendTersedia()}
      />
    </main>
  );
}
