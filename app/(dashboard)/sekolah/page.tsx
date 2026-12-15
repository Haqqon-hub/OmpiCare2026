import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  MapPin,
  Plus,
  School,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { getSekolahDashboardData } from "@/lib/server/sekolah-data";
import { BottomNav, SiteFooter, SiteHeader } from "@/components/layout";
import { SekolahDashboardClient } from "@/components/sekolah";
import { Badge, Card, SimulationLabel, buttonVariants } from "@/components/ui";

export const metadata: Metadata = {
  title: "Dashboard Sekolah",
  description:
    "Peringatan antar-sekolah, konfirmasi kasus MBG, dan pengelolaan kode undangan guru dan siswa.",
};

export const dynamic = "force-dynamic";

const ROLE_LABEL: Record<string, string> = {
  sekolah: "Operator Sekolah",
  guru: "Guru",
  puskesmas: "Puskesmas",
  admin: "Admin Pengawas",
};

export default async function SekolahDashboardPage() {
  const result = await getSekolahDashboardData();

  if (result.status === "unauthenticated") {
    redirect("/masuk?next=/sekolah");
  }

  if (result.status === "forbidden") {
    return (
      <>
        <SiteHeader />
        <div className="flex flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
          <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-12 md:px-6">
            <Card className="space-y-5 text-center">
              <div className="flex flex-col items-center gap-3">
                <span className="grid size-14 place-items-center rounded-2xl bg-warning-soft text-warning">
                  <ShieldAlert className="size-7" aria-hidden="true" />
                </span>
                <h1 className="text-h2 font-bold text-ink">
                  Akses khusus akun Sekolah &amp; Guru
                </h1>
                <p className="max-w-md text-body text-ink-muted">
                  Halaman ini hanya tersedia untuk Operator Sekolah atau Guru
                  terverifikasi. Peran akun Bapak/Ibu saat ini adalah{" "}
                  <strong>{result.peran}</strong>.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3 border-t border-line pt-4">
                <Link href="/" className={buttonVariants({ variant: "primary" })}>
                  Kembali ke Beranda
                </Link>
                <Link
                  href="/masuk"
                  className={buttonVariants({ variant: "secondary" })}
                >
                  Masuk dengan akun lain
                </Link>
              </div>
            </Card>
          </main>
          <SiteFooter />
        </div>
        <BottomNav />
      </>
    );
  }

  const { data } = result;
  const { actor } = data;
  const sekolah = actor.sekolah;
  const roleLabel = ROLE_LABEL[actor.peran] ?? "Sekolah";

  return (
    <>
      <SiteHeader />
      <div className="flex flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        <main className="mx-auto w-full max-w-page flex-1 space-y-8 px-4 py-8 md:px-6 md:py-10">
          {/* Header Dashboard Sekolah */}
          <Card className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="primary" icon={ShieldCheck}>
                  {roleLabel}
                </Badge>
                <SimulationLabel>{data.label_data}</SimulationLabel>
              </div>

              <div className="space-y-1">
                <h1 className="text-h2 font-bold text-ink md:text-h1">
                  {sekolah ? sekolah.nama : "Dashboard Sekolah"}
                </h1>
                <p className="text-body text-ink-muted">
                  Selamat datang, Bapak/Ibu{" "}
                  <span className="font-medium text-ink">{actor.nama_tampil}</span>.
                  Pantau peringatan menu MBG dan kelola konfirmasi sekolah di sini.
                </p>
              </div>

              {sekolah && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-ink-muted">
                  <span className="inline-flex items-center gap-1">
                    <School className="size-3.5 text-primary" aria-hidden="true" />
                    {sekolah.jenjang} · NPSN {sekolah.npsn}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5 text-primary" aria-hidden="true" />
                    Kec. {sekolah.kecamatan}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href={
                  sekolah
                    ? `/lapor?sekolahId=${encodeURIComponent(sekolah.id)}`
                    : "/lapor"
                }
                className={buttonVariants({ variant: "cta" })}
              >
                <Plus className="size-4" aria-hidden="true" />
                Lapor kejadian
              </Link>
              <Link
                href="/"
                className={buttonVariants({ variant: "secondary" })}
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Kembali ke Beranda
              </Link>
            </div>
          </Card>

          <SekolahDashboardClient initialData={data} />
        </main>
        <SiteFooter />
      </div>
      <BottomNav />
    </>
  );
}
