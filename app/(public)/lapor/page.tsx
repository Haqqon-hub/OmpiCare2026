import type { Metadata } from "next";
import {
  getPelaporSession,
  getSekolahUntukLapor,
  isBackendTersedia,
} from "@/lib/server/lapor-data";
import { LaporWizard } from "@/components/lapor";
import { SimulationLabel } from "@/components/ui";

export const metadata: Metadata = {
  title: "Lapor Kejadian MBG",
};

export const dynamic = "force-dynamic";

export default async function LaporPage({
  searchParams,
}: {
  searchParams: Promise<{ sekolahId?: string; tingkat?: string }>;
}) {
  const [{ sekolahId, tingkat }, daftarSekolah, pelaporSession] = await Promise.all([
    searchParams,
    getSekolahUntukLapor(),
    getPelaporSession(),
  ]);

  const modeSimulasiLokal = !isBackendTersedia();
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || undefined;

  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8 md:px-6 md:py-12">
      <header className="space-y-2">
        <SimulationLabel>Data simulasi OmpiCare</SimulationLabel>
        <h1 className="text-h1 font-bold tracking-tight text-ink">
          Laporkan kejadian setelah makan MBG
        </h1>
        <p className="text-body text-ink-muted">
          Tiga langkah singkat, selesai kurang dari 1 menit. Identitasmu tidak ditampilkan ke
          publik maupun pihak dapur.
        </p>
      </header>

      <LaporWizard
        daftarSekolah={daftarSekolah}
        initialSekolahId={sekolahId}
        initialTingkat={tingkat}
        initialSession={pelaporSession}
        modeSimulasiLokal={modeSimulasiLokal}
        turnstileSiteKey={turnstileSiteKey}
      />
    </main>
  );
}
