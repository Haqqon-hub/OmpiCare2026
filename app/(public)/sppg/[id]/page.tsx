import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Building2,
  HeartHandshake,
  MapIcon,
  MapPin,
  MessageSquare,
  Plus,
  School,
  ShieldCheck,
} from "lucide-react";
import { getSppgProfil } from "@/lib/server/sppg-data";
import { formatTanggalWaktu } from "@/lib/format";
import { TanggapanCard } from "@/components/kasus";
import { BadgeList, TrenChart, TrustRing } from "@/components/sppg";
import {
  Badge,
  Card,
  LevelBadge,
  SimulationLabel,
  buttonVariants,
} from "@/components/ui";

export const metadata: Metadata = {
  title: "Profil Dapur SPPG",
  description:
    "Profil dapur SPPG, skor kepercayaan, badge terverifikasi, sekolah yang dilayani, dan riwayat kasus.",
};

export const dynamic = "force-dynamic";

export default async function ProfilSppgPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getSppgProfil(id);

  if (!result.found) {
    return (
      <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8 md:px-6 md:py-12">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 text-label font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Kembali ke Beranda
        </Link>

        <Card className="space-y-5 text-center">
          <div className="flex flex-col items-center gap-3">
            <span className="grid size-14 place-items-center rounded-2xl bg-signal-soft text-signal-text">
              <Building2 className="size-7" aria-hidden="true" />
            </span>
            <h1 className="text-h2 font-bold text-ink">
              Profil dapur SPPG tidak ditemukan
            </h1>
            <p className="max-w-md text-body text-ink-muted">{result.message}</p>
          </div>

          <div className="flex flex-wrap justify-center gap-3 border-t border-line pt-4">
            <Link href="/" className={buttonVariants({ variant: "primary" })}>
              Kembali ke Beranda
            </Link>
            <Link href="/peta" className={buttonVariants({ variant: "secondary" })}>
              <MapIcon className="size-4" aria-hidden="true" />
              Buka Peta Pemantauan
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  const { data } = result;
  const { sppg, sekolah_dilayani, riwayat_kasus, tanggapan_dapur, tren_8_minggu } =
    data;

  return (
    <main className="mx-auto w-full max-w-page space-y-6 px-4 py-8 md:space-y-8 md:px-6 md:py-10">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 text-label font-medium text-primary hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Kembali ke Beranda
          </Link>
          <Link
            href="/peta"
            className="inline-flex min-h-11 items-center gap-1.5 text-label font-medium text-ink-muted hover:text-ink hover:underline"
          >
            <MapIcon className="size-4" aria-hidden="true" />
            Lihat di Peta
          </Link>
        </div>

        <SimulationLabel>{data.label_data}</SimulationLabel>
      </div>

      {/* 1. Header Profil SPPG */}
      <Card className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <LevelBadge level={sppg.level_saat_ini} />
            <Badge tone="neutral">{sppg.kode}</Badge>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-h2 font-bold text-ink md:text-h1">
              {sppg.nama}
            </h1>
            <p className="inline-flex items-start gap-1.5 text-body text-ink-muted">
              <MapPin className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
              <span>
                {sppg.alamat} · Kec. {sppg.kecamatan}
              </span>
            </p>
          </div>

          <BadgeList badges={sppg.badges} />

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/lapor"
              className={buttonVariants({ variant: "cta" })}
            >
              <Plus className="size-4" aria-hidden="true" />
              Laporkan kejadian
            </Link>
            <Link
              href="/lapor?tingkat=apresiasi"
              className={buttonVariants({ variant: "secondary" })}
            >
              <HeartHandshake className="size-4 text-primary" aria-hidden="true" />
              Beri apresiasi
            </Link>
          </div>
        </div>

        <TrustRing
          score={sppg.skor_kepercayaan}
          label={sppg.label_kepercayaan}
        />
      </Card>

      {/* 2. Sekolah yang Dilayani + Tren 8 Minggu */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <School className="size-5 text-primary" aria-hidden="true" />
              <h2 className="font-heading text-h3 font-semibold text-ink">
                Sekolah yang Dilayani
              </h2>
            </div>
            <span className="rounded-full bg-canvas px-2.5 py-0.5 text-caption font-medium tabular-nums text-ink-muted">
              {sekolah_dilayani.length} sekolah
            </span>
          </div>

          {sekolah_dilayani.length > 0 ? (
            <ul className="divide-y divide-line">
              {sekolah_dilayani.map((sek) => (
                <li
                  key={sek.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-label font-semibold text-ink">
                      {sek.nama}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-caption text-ink-muted">
                      <span>
                        {sek.jenjang} · NPSN {sek.npsn}
                      </span>
                      {sek.terverifikasi && (
                        <Badge tone="primary" icon={ShieldCheck}>
                          Terverifikasi
                        </Badge>
                      )}
                    </div>
                  </div>

                  <Link
                    href={`/lapor?sekolahId=${encodeURIComponent(sek.id)}`}
                    className={buttonVariants({ variant: "ghost" })}
                  >
                    Lapor
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-label text-ink-muted">
              Belum ada sekolah terdaftar untuk dapur ini.
            </p>
          )}
        </Card>

        <Card className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="size-5 text-primary" aria-hidden="true" />
              <h2 className="font-heading text-h3 font-semibold text-ink">
                Tren Laporan 8 Minggu
              </h2>
            </div>
            <SimulationLabel />
          </div>

          <TrenChart data={tren_8_minggu} />
        </Card>
      </div>

      {/* 3. Riwayat Kasus Terverifikasi (waspada / terkonfirmasi / selesai saja) */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h2 className="font-heading text-h3 font-semibold text-ink">
              Riwayat Kasus Terverifikasi
            </h2>
            <p className="text-caption text-ink-muted">
              Hanya menampilkan kasus yang sudah terverifikasi (level Waspada ke atas)
              atau selesai ditangani.
            </p>
          </div>
          <span className="rounded-full bg-canvas px-2.5 py-0.5 text-caption font-medium tabular-nums text-ink-muted">
            {riwayat_kasus.length} kasus
          </span>
        </div>

        {riwayat_kasus.length > 0 ? (
          <ul className="space-y-3">
            {riwayat_kasus.map((kasus) => (
              <li
                key={kasus.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-canvas p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <LevelBadge level={kasus.level} />
                    <span className="text-caption tabular-nums text-ink-muted">
                      {formatTanggalWaktu(kasus.dibuka_at)} ·{" "}
                      {kasus.jumlah_laporan} laporan
                    </span>
                  </div>
                  {kasus.ringkasan_tindak_lanjut && (
                    <p className="text-label text-ink">
                      {kasus.ringkasan_tindak_lanjut}
                    </p>
                  )}
                </div>

                <Link
                  href={`/kasus/${kasus.id}`}
                  className={buttonVariants({
                    variant: "secondary",
                    className: "shrink-0",
                  })}
                >
                  Lihat detail kasus
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex items-center gap-3 rounded-xl border border-line bg-canvas p-4 text-label text-ink-muted">
            <ShieldCheck
              className="size-5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <p>Belum ada riwayat kasus terverifikasi untuk dapur ini.</p>
          </div>
        )}
      </Card>

      {/* 4. Tanggapan Dapur (Hak Jawab SPPG) */}
      <section aria-labelledby="heading-tanggapan-sppg" className="space-y-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="size-5 text-primary" aria-hidden="true" />
          <h2
            id="heading-tanggapan-sppg"
            className="font-heading text-h3 font-semibold text-ink"
          >
            Tanggapan Dapur (Hak Jawab)
          </h2>
        </div>

        {tanggapan_dapur.length > 0 ? (
          <div className="space-y-4">
            {tanggapan_dapur.map((item) => (
              <div key={item.id} className="space-y-2">
                <TanggapanCard
                  item={item}
                  isSimulasi={sppg.is_simulasi}
                />
                <div>
                  <Link
                    href={`/kasus/${item.kasus_id}`}
                    className="inline-flex min-h-11 items-center gap-1 text-caption font-semibold text-primary hover:underline"
                  >
                    Lihat kasus terkait
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Card className="border-l-4 border-l-primary">
            <p className="text-label text-ink-muted">
              Belum ada tanggapan resmi yang dipublikasikan oleh dapur ini.
            </p>
          </Card>
        )}
      </section>
    </main>
  );
}
