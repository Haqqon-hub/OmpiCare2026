import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  Ban,
  Calendar,
  Clock,
  GraduationCap,
  MapPin,
  School,
  SearchX,
  Ticket,
  Users,
} from "lucide-react";
import { UndanganKlaimForm, UndanganKodeForm } from "@/components/auth";
import {
  Badge,
  Card,
  CardDescription,
  CardTitle,
  SimulationLabel,
  buttonVariants,
} from "@/components/ui";
import {
  CONTOH_UNDANGAN_SIMULASI,
  type UndanganErrorCode,
} from "@/lib/auth-types";
import { formatTanggalWaktu } from "@/lib/format";
import { getUndanganByKode } from "@/lib/server/auth-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Klaim Undangan Sekolah",
  description:
    "Aktivasi akun guru atau siswa melalui kode undangan resmi sekolah di OmpiCare.",
};

const ERROR_META: Record<
  UndanganErrorCode,
  {
    title: string;
    badge: string;
    tone: "warning" | "danger" | "signal";
    icon: typeof SearchX;
  }
> = {
  INVITE_NOT_FOUND: {
    title: "Kode Undangan Tidak Ditemukan",
    badge: "Tidak ditemukan",
    tone: "signal",
    icon: SearchX,
  },
  INVITE_REVOKED: {
    title: "Kode Undangan Telah Dicabut",
    badge: "Dicabut sekolah",
    tone: "danger",
    icon: Ban,
  },
  INVITE_EXPIRED: {
    title: "Masa Berlaku Undangan Berakhir",
    badge: "Kedaluwarsa",
    tone: "warning",
    icon: Clock,
  },
  INVITE_MAXED_OUT: {
    title: "Kuota Kode Undangan Sudah Penuh",
    badge: "Kuota habis",
    tone: "warning",
    icon: Users,
  },
};

export default async function UndanganKodePage({
  params,
}: {
  params: Promise<{ kode: string }>;
}) {
  const { kode } = await params;
  const result = await getUndanganByKode(kode);

  if (result.status === "invalid") {
    const meta = ERROR_META[result.code];
    const StatusIcon = meta.icon;

    return (
      <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8 md:px-6 md:py-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/masuk"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-label font-medium text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Kembali ke halaman Masuk
          </Link>
          {result.mode_simulasi_lokal && <SimulationLabel />}
        </div>

        <Card className="space-y-5">
          <div className="space-y-2">
            <Badge tone={meta.tone} icon={StatusIcon}>
              {meta.badge}
            </Badge>
            <h1 className="font-display text-h1 font-bold tracking-tight text-ink">
              {meta.title}
            </h1>
            <p className="text-body text-ink-muted">{result.pesan}</p>
            {result.kode && (
              <p className="text-label text-ink-muted">
                Kode yang diperiksa:{" "}
                <span className="rounded-lg border border-line bg-canvas px-2 py-0.5 font-mono font-semibold text-ink">
                  {result.kode}
                </span>
              </p>
            )}
          </div>

          <div className="border-t border-line pt-4">
            <UndanganKodeForm initialKode={result.kode} />
          </div>

          {result.mode_simulasi_lokal && (
            <div className="space-y-2 border-t border-line pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-caption font-medium text-ink-muted">
                  Contoh kode aktif untuk pengujian:
                </span>
                <SimulationLabel>Simulasi</SimulationLabel>
              </div>
              <div className="flex flex-wrap gap-2">
                {CONTOH_UNDANGAN_SIMULASI.map((item) => (
                  <Link
                    key={item.kode}
                    href={`/undangan/${item.kode}`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-line bg-canvas px-3 py-2 text-caption font-medium text-ink transition-colors hover:border-primary/40 hover:bg-primary-soft/50"
                  >
                    <span className="font-mono font-semibold">{item.kode}</span>
                    <span className="text-ink-muted">· {item.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/masuk"
              className={buttonVariants({ variant: "secondary" })}
            >
              Masuk dengan metode lain
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  const { undangan } = result;
  const isSiswa = undangan.peran === "siswa";

  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8 md:px-6 md:py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/masuk"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-label font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Kembali ke halaman Masuk
        </Link>
        <SimulationLabel>{undangan.label_data}</SimulationLabel>
      </div>

      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="primary" icon={isSiswa ? GraduationCap : School}>
            {isSiswa
              ? `Undangan Siswa · Kelas ${undangan.kelas ?? "-"}`
              : "Undangan Guru · Bobot verifikasi lebih tinggi"}
          </Badge>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 font-mono text-caption font-semibold text-ink">
            <Ticket className="size-3.5 text-primary" aria-hidden="true" />
            {undangan.kode}
          </span>
        </div>
        <h1 className="font-display text-h1 font-bold tracking-tight text-ink">
          Klaim Undangan Sekolah
        </h1>
        <p className="text-body text-ink-muted">
          {undangan.sekolah
            ? `Kode undangan resmi dari ${undangan.sekolah.nama}.`
            : "Kode undangan resmi sekolah OmpiCare."}
        </p>
      </header>

      {/* Ringkasan informasi sekolah & masa berlaku kode */}
      <Card className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1">
          <p className="flex items-center gap-1.5 text-caption font-medium text-ink-muted">
            <MapPin className="size-3.5" aria-hidden="true" />
            Sekolah
          </p>
          <p className="text-label font-semibold text-ink">
            {undangan.sekolah?.nama ?? "Sekolah Terdaftar"}
          </p>
          {undangan.sekolah && (
            <p className="text-caption text-ink-muted">
              {undangan.sekolah.jenjang} · Kec. {undangan.sekolah.kecamatan}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <p className="flex items-center gap-1.5 text-caption font-medium text-ink-muted">
            <Users className="size-3.5" aria-hidden="true" />
            Sisa Kuota
          </p>
          <p className="text-label font-semibold text-ink">
            {undangan.sisa_kuota} dari {undangan.maks_pakai} akun
          </p>
          <p className="text-caption text-ink-muted">
            {isSiswa ? `Khusus kelas ${undangan.kelas ?? "-"}` : "Peran Guru"}
          </p>
        </div>

        <div className="space-y-1">
          <p className="flex items-center gap-1.5 text-caption font-medium text-ink-muted">
            <Calendar className="size-3.5" aria-hidden="true" />
            Berlaku Sampai
          </p>
          <p className="text-label font-semibold text-ink">
            {formatTanggalWaktu(undangan.berlaku_sampai)}
          </p>
          <p className="text-caption text-ink-muted">Status aktif</p>
        </div>
      </Card>

      <UndanganKlaimForm undangan={undangan} />
    </main>
  );
}
