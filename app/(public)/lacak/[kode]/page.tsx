import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarClock,
  FileCheck2,
  FlaskConical,
  HeartHandshake,
  Lock,
  MapPin,
  SearchX,
  XCircle,
} from "lucide-react";
import {
  CONTOH_KODE_SIMULASI,
  getLacakByKode,
} from "@/lib/server/lacak-data";
import {
  KATEGORI_LABEL,
  bolehTampilNamaDapur,
  formatTanggalWaktu,
} from "@/lib/format";
import { LacakSearchForm } from "@/components/lacak";
import { StatusTimeline, TanggapanSection } from "@/components/kasus";
import {
  Badge,
  Card,
  LevelBadge,
  SimulationLabel,
  buttonVariants,
  type Level,
} from "@/components/ui";

export const metadata: Metadata = {
  title: "Detail Lacak Laporan",
};

export const dynamic = "force-dynamic";

function StatusBadgeLaporan({
  tingkat,
  level,
}: {
  tingkat: "darurat" | "kualitas" | "apresiasi";
  level: string | null;
}) {
  if (tingkat === "apresiasi" && !level) {
    return (
      <Badge tone="primary" icon={HeartHandshake}>
        Apresiasi tercatat
      </Badge>
    );
  }
  if (
    level === "sinyal" ||
    level === "waspada" ||
    level === "terkonfirmasi" ||
    level === "selesai"
  ) {
    return <LevelBadge level={level as Level} />;
  }
  if (level === "ditolak") {
    return (
      <Badge tone="danger" icon={XCircle}>
        Tidak dapat diverifikasi
      </Badge>
    );
  }
  return (
    <Badge tone="signal" icon={FileCheck2}>
      Diterima
    </Badge>
  );
}

export default async function LacakDetailPage({
  params,
}: {
  params: Promise<{ kode: string }>;
}) {
  const { kode } = await params;
  const result = await getLacakByKode(kode);

  if (!result.found) {
    return (
      <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8 md:px-6 md:py-12">
        <Link
          href="/lacak"
          className="inline-flex min-h-11 items-center gap-1.5 text-label font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Kembali ke Lacak Laporan
        </Link>

        <Card className="space-y-5 text-center">
          <div className="flex flex-col items-center gap-3">
            <span className="grid size-14 place-items-center rounded-2xl bg-signal-soft text-signal-text">
              <SearchX className="size-7" aria-hidden="true" />
            </span>
            <h1 className="text-h2 font-bold text-ink">
              Kode lacak tidak ditemukan
            </h1>
            {result.kode && (
              <p className="font-mono text-label font-semibold tracking-wider text-ink-muted">
                {result.kode}
              </p>
            )}
            <p className="max-w-md text-body text-ink-muted">{result.message}</p>
          </div>

          <div className="border-t border-line pt-5 text-left">
            <LacakSearchForm initialKode={result.kode} />
          </div>

          <div className="space-y-2 border-t border-line pt-4 text-left">
            <p className="text-caption font-medium text-ink-muted">
              Atau coba kode simulasi yang tersedia:
            </p>
            <div className="flex flex-wrap gap-2">
              {CONTOH_KODE_SIMULASI.map((c) => (
                <Link
                  key={c.kode}
                  href={`/lacak/${encodeURIComponent(c.kode)}`}
                  className="inline-flex min-h-11 items-center rounded-xl border border-line bg-canvas px-3 font-mono text-caption font-semibold text-ink hover:border-primary/40 hover:bg-primary-soft/40"
                >
                  {c.kode}
                </Link>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 border-t border-line pt-4">
            <Link href="/" className={buttonVariants({ variant: "secondary" })}>
              Kembali ke beranda
            </Link>
            <Link href="/lapor" className={buttonVariants({ variant: "cta" })}>
              Buat laporan baru
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  const { data } = result;
  const { laporan, kasus, tanggapan_sppg, hasil_lab, timeline } = data;
  const isPublicKasus =
    kasus !== null &&
    ["sinyal", "waspada", "terkonfirmasi", "selesai"].includes(kasus.level);
  const canShowSppg =
    kasus !== null &&
    bolehTampilNamaDapur(kasus.level as Level) &&
    Boolean(kasus.sppg_id);
  const showEmptyHakJawab =
    kasus !== null &&
    ["waspada", "terkonfirmasi", "selesai"].includes(kasus.level);

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8 md:px-6 md:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/lacak"
          className="inline-flex min-h-11 items-center gap-1.5 text-label font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Lacak kode lain
        </Link>
        <SimulationLabel>{data.label_data}</SimulationLabel>
      </div>

      {/* 1. Ringkasan Laporan */}
      <Card className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-caption font-medium uppercase tracking-wider text-ink-muted">
              Kode lacak laporan
            </p>
            <h1 className="font-heading text-h2 font-bold tracking-wider text-ink tabular-nums">
              {laporan.kode_lacak}
            </h1>
          </div>
          <StatusBadgeLaporan
            tingkat={laporan.tingkat}
            level={kasus?.level ?? null}
          />
        </div>

        <dl className="grid grid-cols-1 gap-3 rounded-xl border border-line bg-canvas p-4 text-label sm:grid-cols-2">
          <div>
            <dt className="text-caption text-ink-muted">Wilayah</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-ink">
              <MapPin className="size-4 text-primary" aria-hidden="true" />
              {laporan.kecamatan ? `Kec. ${laporan.kecamatan}` : "Terdaftar"}
            </dd>
          </div>

          <div>
            <dt className="text-caption text-ink-muted">Kategori</dt>
            <dd className="mt-0.5 flex flex-wrap gap-1.5">
              {laporan.kategori.map((kat) => (
                <Badge key={kat} tone="neutral">
                  {KATEGORI_LABEL[kat] ?? kat}
                </Badge>
              ))}
            </dd>
          </div>

          <div>
            <dt className="text-caption text-ink-muted">Perkiraan waktu makan</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1.5 font-medium tabular-nums text-ink">
              <CalendarClock className="size-4 text-ink-muted" aria-hidden="true" />
              {formatTanggalWaktu(laporan.waktu_makan)}
            </dd>
          </div>

          <div>
            <dt className="text-caption text-ink-muted">Dikirim pada</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-ink">
              {formatTanggalWaktu(laporan.dikirim_at)}
            </dd>
          </div>

          {kasus && (
            <div className="border-t border-line pt-3 sm:col-span-2">
              <dt className="text-caption text-ink-muted">Dapur SPPG</dt>
              <dd className="mt-1">
                {canShowSppg && kasus.sppg_id ? (
                  <Link
                    href={`/sppg/${kasus.sppg_id}`}
                    className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary hover:underline"
                  >
                    <Building2 className="size-4 shrink-0" aria-hidden="true" />
                    {kasus.sppg_nama}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <span className="inline-flex items-center gap-2 text-label text-ink-muted">
                    <Lock className="size-4 shrink-0" aria-hidden="true" />
                    Disembunyikan hingga terverifikasi
                  </span>
                )}
              </dd>
            </div>
          )}
        </dl>

        {kasus?.ringkasan_tindak_lanjut && (
          <div className="rounded-xl border border-line bg-surface p-3.5">
            <p className="text-caption font-medium text-ink-muted">
              Ringkasan tindak lanjut
            </p>
            <p className="mt-1 text-body text-ink">
              {kasus.ringkasan_tindak_lanjut}
            </p>
          </div>
        )}

        {isPublicKasus && kasus && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-caption text-ink-muted">
              Tergabung dalam kasus pemantauan ({kasus.jumlah_laporan} laporan masuk)
            </p>
            <Link
              href={`/kasus/${kasus.id}`}
              className={buttonVariants({ variant: "secondary" })}
            >
              Lihat detail kasus
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        )}
      </Card>

      {/* 2. Kartu Hak Jawab SPPG — selalu tampil di bawah ringkasan (DESIGN.md §4.9) */}
      <TanggapanSection
        items={tanggapan_sppg}
        showEmptyNote={showEmptyHakJawab}
        isSimulasi={kasus?.is_simulasi ?? true}
      />

      {/* 3. Hasil Uji Laboratorium (jika sudah tersedia) */}
      {hasil_lab.length > 0 && (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FlaskConical
                className="size-5 text-primary"
                aria-hidden="true"
              />
              <h2 className="font-heading text-h3 font-semibold text-ink">
                Hasil Uji Laboratorium
              </h2>
            </div>
            <SimulationLabel />
          </div>

          <ul className="space-y-3">
            {hasil_lab.map((lab) => (
              <li
                key={lab.id}
                className="space-y-2 rounded-xl border border-line bg-canvas p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge
                    tone={lab.positif ? "danger" : "primary"}
                    icon={FlaskConical}
                  >
                    {lab.positif ? "Hasil uji positif" : "Hasil uji negatif"}
                  </Badge>
                  <span className="text-caption tabular-nums text-ink-muted">
                    {formatTanggalWaktu(lab.created_at)}
                  </span>
                </div>
                <p className="text-body text-ink">{lab.ringkasan}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* 4. Timeline Status Vertikal (DESIGN.md §4.8) */}
      <Card className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-heading text-h3 font-semibold text-ink">
            Perkembangan Laporan
          </h2>
          <p className="text-caption text-ink-muted">
            Langkah yang belum terjadi ditampilkan dengan garis abu-abu terputus.
          </p>
        </div>

        <StatusTimeline
          tingkat={laporan.tingkat}
          level={kasus?.level ?? null}
          logs={timeline}
          dikirimAt={laporan.dikirim_at}
          hasLab={hasil_lab.length > 0}
        />
      </Card>

      {/* 5. Lacak kode lain */}
      <Card>
        <LacakSearchForm compact />
      </Card>
    </main>
  );
}
