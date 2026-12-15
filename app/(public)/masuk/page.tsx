import type { Metadata } from "next";
import { MasukClient } from "@/components/auth";
import { sanitizeNextPath } from "@/lib/auth-types";
import {
  getCurrentSessionSummary,
  isLocalSimulationMode,
} from "@/lib/server/auth-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Masuk",
  description:
    "Masuk ke OmpiCare untuk akun sekolah, guru, SPPG, Puskesmas, admin, atau pelapor OTP simulasi.",
};

export default async function MasukPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const nextPath = sanitizeNextPath(resolvedSearchParams.next);
  const [initialSession, modeSimulasiLokal] = await Promise.all([
    getCurrentSessionSummary(),
    Promise.resolve(isLocalSimulationMode()),
  ]);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 overflow-x-clip px-4 py-5 sm:space-y-6 sm:py-8 md:px-6 md:py-12">
      <header className="space-y-1.5 sm:space-y-2">
        <h1 className="font-display text-h2 font-bold tracking-tight text-ink sm:text-h1">
          Masuk ke OmpiCare
        </h1>
        <p className="max-w-2xl text-label text-ink-muted sm:text-body">
          Akses dashboard sekolah, dapur SPPG, Puskesmas, admin pengawas, atau
          verifikasi pelapor via OTP simulasi. Pelapor publik tetap bisa mengirim
          laporan secara anonim tanpa akun.
        </p>
      </header>

      <MasukClient
        initialSession={initialSession}
        nextPath={nextPath}
        modeSimulasiLokal={modeSimulasiLokal}
      />
    </main>
  );
}
