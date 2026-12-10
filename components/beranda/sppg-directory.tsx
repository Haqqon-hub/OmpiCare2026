import Link from "next/link";
import {
  ArrowRight,
  ClipboardCheck,
  Clock,
  HeartHandshake,
  MapPin,
  School,
  ShieldCheck,
} from "lucide-react";
import type { SppgDirectoryItem } from "@/lib/beranda-types";
import { formatSlhsLabel } from "@/lib/format";
import { Badge, Card, LevelBadge, SimulationLabel } from "@/components/ui";

export function SppgDirectory({
  items,
  labelSumber,
}: {
  items: SppgDirectoryItem[];
  labelSumber: string;
}) {
  return (
    <section aria-labelledby="heading-direktori" className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 id="heading-direktori" className="text-h2 font-bold">
            Direktori Dapur SPPG
          </h2>
          <p className="text-label text-ink-muted">
            Setiap badge menunjukkan data yang dapat dibuktikan di sistem, bukan klaim sepihak.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <SimulationLabel>{labelSumber}</SimulationLabel>
          <Link
            href="/metodologi"
            className="inline-flex min-h-11 items-center text-label font-medium text-primary hover:underline"
          >
            Bagaimana skor dihitung?
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 md:gap-6">
        {items.map((dapur) => (
          <Card key={dapur.id} className="flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <LevelBadge level={dapur.level_saat_ini} />
                <div className="text-right">
                  <p className="font-heading text-h3 font-bold tabular-nums text-ink">
                    {dapur.skor_kepercayaan}
                    <span className="text-caption font-medium text-ink-muted"> / 100</span>
                  </p>
                  <p className="text-caption font-medium text-ink-muted">
                    {dapur.label_kepercayaan}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="font-heading text-h3 font-semibold text-ink">{dapur.nama}</h3>
                <p className="mt-1 inline-flex items-center gap-1.5 text-caption text-ink-muted">
                  <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                  Kec. {dapur.kecamatan} ·{" "}
                  <span className="inline-flex items-center gap-1">
                    <School className="size-3.5" aria-hidden="true" />
                    {dapur.jumlah_sekolah} sekolah
                  </span>
                </p>
              </div>

              {/* Badge faktual yang bisa dibuktikan (DESIGN.md §4.6) */}
              <div className="flex flex-wrap gap-1.5">
                <Badge
                  tone={dapur.slhs_status === "aktif" ? "primary" : "warning"}
                  icon={ClipboardCheck}
                >
                  {formatSlhsLabel(dapur.slhs_status, dapur.slhs_berlaku)}
                </Badge>

                {dapur.tanpa_insiden_90_hari && (
                  <Badge tone="primary" icon={ShieldCheck}>
                    Tanpa insiden terverifikasi 90 hari
                  </Badge>
                )}

                {dapur.respons_cepat && (
                  <Badge tone="neutral" icon={Clock}>
                    Respons &lt; 24 jam
                  </Badge>
                )}

                {dapur.apresiasi_bulan_ini > 0 && (
                  <Badge tone="primary" icon={HeartHandshake}>
                    {dapur.apresiasi_bulan_ini} apresiasi bulan ini
                  </Badge>
                )}
              </div>
            </div>

            <div className="border-t border-line pt-3">
              <Link
                href={`/sppg/${dapur.id}`}
                className="inline-flex min-h-11 items-center gap-1.5 text-label font-semibold text-primary hover:underline"
              >
                Lihat profil dapur
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}
