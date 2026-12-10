import Link from "next/link";
import {
  ClipboardCheck,
  Clock,
  FlaskConical,
  HeartHandshake,
  Radar,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import type { BentoStatsData } from "@/lib/beranda-types";
import {
  KATEGORI_LABEL,
  formatAngka,
  formatDesimal,
  formatWaktuRelatif,
} from "@/lib/format";
import { Badge, Card, CardDescription, SimulationLabel } from "@/components/ui";

function TrendSparkline({ points }: { points: Array<{ label: string; jumlah: number }> }) {
  const safePoints = points.length > 0 ? points : [{ label: "Hari ini", jumlah: 0 }];
  const maxVal = Math.max(1, ...safePoints.map((p) => p.jumlah));
  const width = 220;
  const height = 56;
  const padX = 6;
  const padY = 6;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const coords = safePoints.map((p, idx) => {
    const x =
      safePoints.length === 1
        ? width / 2
        : padX + (idx / (safePoints.length - 1)) * usableW;
    const y = padY + usableH - (p.jumlah / maxVal) * usableH;
    return { x, y, ...p };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${height} L${coords[0].x.toFixed(1)},${height} Z`;

  return (
    <div className="space-y-1">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-14 w-full overflow-visible"
        role="img"
        aria-label={`Tren laporan 7 hari terakhir: ${safePoints.map((p) => `${p.label} ${p.jumlah}`).join(", ")}`}
      >
        <path d={areaPath} fill="#ECFDF5" />
        <path
          d={linePath}
          fill="none"
          stroke="#10B981"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((c) => (
          <circle key={c.label} cx={c.x} cy={c.y} r="2.75" fill="#047857" />
        ))}
      </svg>
      <div className="flex justify-between text-[11px] text-ink-muted">
        <span>{safePoints[0]?.label}</span>
        <span>7 hari terakhir</span>
        <span>{safePoints[safePoints.length - 1]?.label}</span>
      </div>
    </div>
  );
}

export function BentoStats({
  stats,
  labelSumber,
}: {
  stats: BentoStatsData;
  labelSumber: string;
}) {
  const latestApresiasi = stats.apresiasi_terbaru[0] ?? null;

  return (
    <section aria-labelledby="heading-bento" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 id="heading-bento" className="text-h2 font-bold">
            Ringkasan Transparansi
          </h2>
          <p className="text-label text-ink-muted">
            Rekap penanganan laporan dan kelengkapan sertifikat dapur SPPG.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SimulationLabel>{labelSumber}</SimulationLabel>
          <Link
            href="/transparansi"
            className="inline-flex min-h-11 items-center text-label font-medium text-primary hover:underline"
          >
            Lihat statistik moderasi
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4 md:gap-6">
        {/* 1. Laporan bulan ini (2x1) */}
        <Card className="flex flex-col justify-between gap-4 md:col-span-2">
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardDescription>Laporan bulan ini</CardDescription>
              <p className="mt-1 font-heading text-stat font-bold tabular-nums text-ink">
                {formatAngka(stats.laporan_bulan_ini)}
              </p>
            </div>
            <Badge tone="primary">7 hari terakhir</Badge>
          </div>
          <TrendSparkline points={stats.tren_harian} />
        </Card>

        {/* 2. Ditindaklanjuti (1x1) */}
        <Card className="flex flex-col justify-between gap-4">
          <div>
            <CardDescription>Ditindaklanjuti</CardDescription>
            <p className="mt-1 font-heading text-stat font-bold tabular-nums text-ink">
              {stats.persentase_ditindaklanjuti}%
            </p>
          </div>
          <div className="space-y-1.5">
            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-signal-soft"
              role="progressbar"
              aria-valuenow={stats.persentase_ditindaklanjuti}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Persentase kasus ditindaklanjuti"
            >
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${Math.min(100, Math.max(0, stats.persentase_ditindaklanjuti))}%` }}
              />
            </div>
            <p className="text-caption text-ink-muted">Dari kasus terverifikasi &amp; selesai</p>
          </div>
        </Card>

        {/* 3. Rata-rata waktu respons (1x1) */}
        <Card className="flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <CardDescription>Rata-rata waktu respons</CardDescription>
              <p className="mt-1 font-heading text-stat font-bold tabular-nums text-ink">
                {formatDesimal(stats.rata_jam_respons)} jam
              </p>
            </div>
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
              <Clock className="size-5" aria-hidden="true" />
            </span>
          </div>
          <p className="text-caption text-ink-muted">
            Dari laporan masuk hingga verifikasi awal admin
          </p>
        </Card>

        {/* 4. Dapur ber-SLHS aktif (1x1) */}
        <Card className="flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <CardDescription>Dapur ber-SLHS aktif</CardDescription>
              <p className="mt-1 font-heading text-stat font-bold tabular-nums text-ink">
                {stats.dapur_slhs_aktif} / {stats.total_dapur}
              </p>
            </div>
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
              <ClipboardCheck className="size-5" aria-hidden="true" />
            </span>
          </div>
          <p className="text-caption text-ink-muted">
            Memiliki Sertifikat Laik Higiene Sanitasi berlaku
          </p>
        </Card>

        {/* 5. Status hari ini (1x1) */}
        <Card className="flex flex-col justify-between gap-3">
          <CardDescription>Status hari ini</CardDescription>
          <ul className="space-y-2 text-label">
            <li className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-primary">
                <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                Aman
              </span>
              <span className="font-semibold tabular-nums text-ink">
                {stats.status_hari_ini.aman}
              </span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-signal-text">
                <Radar className="size-4 shrink-0" aria-hidden="true" />
                Sedang dicek
              </span>
              <span className="font-semibold tabular-nums text-ink">
                {stats.status_hari_ini.sinyal}
              </span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-warning">
                <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
                Waspada
              </span>
              <span className="font-semibold tabular-nums text-ink">
                {stats.status_hari_ini.waspada}
              </span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-danger">
                <FlaskConical className="size-4 shrink-0" aria-hidden="true" />
                Terkonfirmasi lab
              </span>
              <span className="font-semibold tabular-nums text-ink">
                {stats.status_hari_ini.terkonfirmasi}
              </span>
            </li>
          </ul>
        </Card>

        {/* 6. Apresiasi terbaru (2x1) */}
        <Card className="flex flex-col justify-between gap-3 md:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-label font-medium text-primary">
              <HeartHandshake className="size-4 shrink-0" aria-hidden="true" />
              Apresiasi terbaru
            </div>
            <Link
              href="/lapor?tingkat=apresiasi"
              className="text-caption font-medium text-primary hover:underline"
            >
              Kirim apresiasi
            </Link>
          </div>

          {latestApresiasi ? (
            <div className="space-y-2">
              <blockquote className="text-body font-medium text-ink">
                &ldquo;{latestApresiasi.kutipan}&rdquo;
              </blockquote>
              <div className="flex flex-wrap items-center gap-2 text-caption text-ink-muted">
                {latestApresiasi.kategori[0] && (
                  <Badge tone="primary">{KATEGORI_LABEL[latestApresiasi.kategori[0]]}</Badge>
                )}
                {latestApresiasi.kecamatan && (
                  <span>Kec. {latestApresiasi.kecamatan}</span>
                )}
                <span>· {formatWaktuRelatif(latestApresiasi.waktu)}</span>
              </div>
            </div>
          ) : (
            <p className="text-label text-ink-muted">
              Belum ada apresiasi terbaru. Orang tua dan siswa bisa mengapresiasi menu yang baik
              dan bersih lewat form laporan.
            </p>
          )}
        </Card>
      </div>
    </section>
  );
}
