import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarClock,
  Camera,
  FileSearch,
  FileText,
  FlaskConical,
  HeartPulse,
  Lock,
  MapIcon,
  MapPin,
  School,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { getKasusDetailPublik } from "@/lib/server/kasus-data";
import { KATEGORI_LABEL, formatTanggalWaktu } from "@/lib/format";
import { StatusTimeline, TanggapanSection } from "@/components/kasus";
import {
  Badge,
  Card,
  LevelBadge,
  SimulationLabel,
  buttonVariants,
} from "@/components/ui";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: "Detail Kasus",
  description:
    "Ringkasan kasus pemantauan keamanan pangan MBG, hak jawab dapur SPPG, dan timeline status.",
};

export const dynamic = "force-dynamic";

function capitalize(word: string): string {
  if (!word) return word;
  return word.charAt(0).toUpperCase() + word.slice(1).replace(/_/g, " ");
}

function getStatusSubtitle(level: "sinyal" | "waspada" | "terkonfirmasi" | "selesai", hasilAkhir: string | null): string {
  if (level === "waspada") return "Waspada, sedang diselidiki";
  if (level === "terkonfirmasi") return "Terkonfirmasi hasil laboratorium";
  if (level === "selesai") {
    if (hasilAkhir === "tidak_terbukti") return "Selesai — hasil lab negatif / tidak terbukti";
    return "Sudah ditindaklanjuti";
  }
  return "Sedang dicek di tingkat kecamatan";
}

export default async function DetailKasusPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getKasusDetailPublik(id);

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
              <FileSearch className="size-7" aria-hidden="true" />
            </span>
            <h1 className="text-h2 font-bold text-ink">Kasus tidak ditemukan</h1>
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
  const { kasus, foto_termoderasi, tanggapan_sppg, hasil_lab, timeline } = data;
  const tingkatInfer = kasus.ringkasan_agregat.kategori.includes("gejala")
    ? "darurat"
    : "kualitas";
  const isDarurat = tingkatInfer === "darurat";
  const CategoryIcon = isDarurat ? HeartPulse : UtensilsCrossed;

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8 md:px-6 md:py-10">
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

      {/* 1. Ringkasan Kasus */}
      <Card className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <LevelBadge level={kasus.level} />
          <span className="inline-flex items-center gap-1.5 text-caption tabular-nums text-ink-muted">
            <CalendarClock className="size-3.5" aria-hidden="true" />
            Dibuka {formatTanggalWaktu(kasus.dibuka_at)}
          </span>
        </div>

        {kasus.sppg ? (
          <div className="space-y-2">
            <h1 className="text-h2 font-bold text-ink">{kasus.sppg.nama}</h1>
            <p className="text-body font-medium text-ink-muted">
              {getStatusSubtitle(kasus.level, kasus.hasil_akhir)}
            </p>
            <div>
              <Link
                href={`/sppg/${kasus.sppg.id}`}
                className="inline-flex min-h-11 items-center gap-1.5 text-label font-semibold text-primary hover:underline"
              >
                <Building2 className="size-4" aria-hidden="true" />
                Lihat profil dapur
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <h1 className="text-h2 font-bold text-ink">
              Area Kec. {kasus.kecamatan}
            </h1>
            <div className="flex items-start gap-2.5 rounded-xl border border-line bg-signal-soft p-3.5 text-label text-signal-text">
              <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p>
                Nama dapur disembunyikan sampai laporan terverifikasi oleh sekolah
                dan admin.
              </p>
            </div>
          </div>
        )}

        {/* Metadata agregat tanpa PII */}
        <dl className="grid grid-cols-1 gap-3 rounded-xl border border-line bg-canvas p-4 text-label sm:grid-cols-2">
          <div>
            <dt className="text-caption text-ink-muted">Wilayah</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-ink">
              <MapPin className="size-4 text-primary" aria-hidden="true" />
              Kec. {kasus.kecamatan}
            </dd>
          </div>

          <div>
            <dt className="text-caption text-ink-muted">Laporan masuk</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1.5 font-medium tabular-nums text-ink">
              <FileText className="size-4 text-ink-muted" aria-hidden="true" />
              {kasus.jumlah_laporan} laporan · {kasus.pelapor_independen} pelapor
              independen
            </dd>
          </div>

          <div>
            <dt className="text-caption text-ink-muted">Sekolah terdampak</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1.5 font-medium tabular-nums text-ink">
              <School className="size-4 text-primary" aria-hidden="true" />
              {kasus.jumlah_sekolah_terdampak} sekolah
            </dd>
          </div>

          {kasus.ringkasan_agregat.estimasi_terdampak_dilaporkan > 0 && (
            <div>
              <dt className="text-caption text-ink-muted">
                Estimasi siswa terdampak
              </dt>
              <dd className="mt-0.5 inline-flex items-center gap-1.5 font-medium tabular-nums text-ink">
                <Users className="size-4 text-warning" aria-hidden="true" />
                {kasus.ringkasan_agregat.estimasi_terdampak_dilaporkan} siswa
              </dd>
            </div>
          )}
        </dl>

        {/* Kategori & gejala agregat */}
        {(kasus.ringkasan_agregat.kategori.length > 0 ||
          kasus.ringkasan_agregat.gejala.length > 0) && (
          <div className="space-y-2.5">
            {kasus.ringkasan_agregat.kategori.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-caption font-medium text-ink-muted">
                  Kategori:
                </span>
                {kasus.ringkasan_agregat.kategori.map((kat) => (
                  <Badge key={kat} tone="neutral">
                    {KATEGORI_LABEL[kat] ?? kat}
                  </Badge>
                ))}
              </div>
            )}

            {kasus.ringkasan_agregat.gejala.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-caption font-medium text-ink-muted">
                  Gejala dilaporkan:
                </span>
                {kasus.ringkasan_agregat.gejala.map((gej) => (
                  <Badge
                    key={gej}
                    tone={kasus.level === "terkonfirmasi" ? "danger" : "warning"}
                  >
                    {capitalize(gej)}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        )}

        {kasus.ringkasan_tindak_lanjut && (
          <div className="rounded-xl border border-line bg-surface p-3.5">
            <p className="text-caption font-medium text-ink-muted">
              Ringkasan tindak lanjut
            </p>
            <p className="mt-1 text-body text-ink">
              {kasus.ringkasan_tindak_lanjut}
            </p>
          </div>
        )}
      </Card>

      {/* 2. Kartu Hak Jawab SPPG — selalu tampil langsung di bawah ringkasan (DESIGN.md §4.9) */}
      <TanggapanSection
        items={tanggapan_sppg}
        showEmptyNote={kasus.level !== "sinyal"}
        isSimulasi={kasus.sppg?.is_simulasi ?? true}
      />

      {/* 3. Dokumentasi Foto Termoderasi (rasio 4:3, tanpa wajah anak) */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Camera className="size-5 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-h3 font-semibold text-ink">
              Dokumentasi Termoderasi
            </h2>
          </div>
          <Badge tone="neutral" icon={Lock}>
            Bebas wajah &amp; data pribadi
          </Badge>
        </div>

        {foto_termoderasi.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {foto_termoderasi.map((foto, idx) => (
              <figure key={foto.id} className="space-y-1.5">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-line bg-canvas">
                  <Image
                    src={foto.url}
                    alt={`Foto makanan termoderasi #${idx + 1} pada kasus ini`}
                    fill
                    sizes="(max-width: 640px) 100vw, 360px"
                    className="object-cover"
                  />
                </div>
                <figcaption className="text-caption text-ink-muted">
                  Lolos moderasi admin · EXIF lokasi dihapus
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div
            className={cn(
              "flex aspect-[4/3] max-h-64 w-full flex-col items-center justify-center gap-3 rounded-xl border border-line p-6 text-center",
              kasus.level === "terkonfirmasi"
                ? "bg-danger-soft/60"
                : kasus.level === "waspada"
                  ? "bg-warning-soft/60"
                  : "bg-signal-soft/70",
            )}
          >
            <span className="grid size-14 place-items-center rounded-2xl bg-surface shadow-card">
              <CategoryIcon
                className={cn(
                  "size-7",
                  kasus.level === "terkonfirmasi"
                    ? "text-danger"
                    : kasus.level === "waspada"
                      ? "text-warning"
                      : "text-signal-text",
                )}
                aria-hidden="true"
              />
            </span>
            <p className="max-w-md text-label text-ink-muted">
              Belum ada foto yang lolos moderasi publik untuk kasus ini. Foto hanya
              ditampilkan setelah dipastikan tidak memuat wajah anak atau data
              pribadi.
            </p>
          </div>
        )}
      </Card>

      {/* 4. Hasil Uji Laboratorium */}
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

      {/* 5. Perkembangan Kasus (Timeline Vertikal) */}
      <Card className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-heading text-h3 font-semibold text-ink">
            Perkembangan Kasus
          </h2>
          <p className="text-caption text-ink-muted">
            Langkah yang belum terjadi ditampilkan dengan garis abu-abu terputus.
          </p>
        </div>

        <StatusTimeline
          tingkat={tingkatInfer}
          level={kasus.level}
          logs={timeline}
          dikirimAt={kasus.dibuka_at}
          hasLab={hasil_lab.length > 0}
        />
      </Card>
    </main>
  );
}
