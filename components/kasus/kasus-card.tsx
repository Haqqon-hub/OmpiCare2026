import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CircleCheck,
  FileText,
  FlaskConical,
  HeartPulse,
  MapPin,
  MessageSquare,
  Radar,
  School,
  TriangleAlert,
  UtensilsCrossed,
} from "lucide-react";
import type { KasusPublikItem } from "@/lib/beranda-types";
import {
  KATEGORI_LABEL,
  bolehTampilNamaDapur,
  formatWaktuRelatif,
} from "@/lib/format";
import { Badge, Card, LevelBadge } from "@/components/ui";
import { cn } from "@/lib/cn";

function getKategoriVisual(kasus: KasusPublikItem) {
  const first = kasus.kategori[0];
  if (first === "gejala") {
    return {
      icon: HeartPulse,
      bg: kasus.level === "terkonfirmasi" ? "bg-danger-soft" : "bg-warning-soft",
      iconColor: kasus.level === "terkonfirmasi" ? "text-danger" : "text-warning",
    };
  }
  if (first === "basi" || first === "benda_asing" || first === "kotor") {
    return {
      icon: UtensilsCrossed,
      bg: "bg-warning-soft",
      iconColor: "text-warning",
    };
  }
  return {
    icon: Radar,
    bg: "bg-signal-soft",
    iconColor: "text-signal-text",
  };
}

function getMiniSteps(level: KasusPublikItem["level"]) {
  if (level === "sinyal") {
    return [
      { label: "Diterima", done: true },
      { label: "Sinyal", done: true },
      { label: "Verifikasi", done: false },
    ];
  }
  if (level === "waspada") {
    return [
      { label: "Sinyal", done: true },
      { label: "Waspada", done: true },
      { label: "Pemeriksaan", done: false },
    ];
  }
  if (level === "terkonfirmasi") {
    return [
      { label: "Waspada", done: true },
      { label: "Hasil lab", done: true },
      { label: "Tindak lanjut", done: false },
    ];
  }
  return [
    { label: "Diverifikasi", done: true },
    { label: "Diperiksa", done: true },
    { label: "Selesai", done: true },
  ];
}

function getRingkasanDefault(kasus: KasusPublikItem): string {
  if (kasus.ringkasan_tindak_lanjut) return kasus.ringkasan_tindak_lanjut;
  if (kasus.level === "sinyal") {
    return "Laporan serupa terdeteksi di area ini. Sedang diperiksa oleh sekolah dan admin.";
  }
  if (kasus.level === "waspada") {
    return "Telah dikonfirmasi pihak sekolah dan sedang dalam pemeriksaan lanjutan.";
  }
  if (kasus.level === "terkonfirmasi") {
    return "Hasil laboratorium terkonfirmasi dan sedang ditangani petugas terkait.";
  }
  return "Pemeriksaan dan tindak lanjut kasus telah selesai.";
}

export function KasusCard({ kasus }: { kasus: KasusPublikItem }) {
  const tampilNamaDapur = bolehTampilNamaDapur(kasus.level) && Boolean(kasus.sppg_nama);
  const visual = getKategoriVisual(kasus);
  const VisualIcon = visual.icon;
  const steps = getMiniSteps(kasus.level);

  return (
    <Card flush className="flex flex-col overflow-hidden">
      {/* Area visual 4:3: foto termoderasi (tanpa wajah) atau ilustrasi ikon kategori */}
      <div className={cn("relative aspect-[4/3] w-full overflow-hidden border-b border-line", visual.bg)}>
        {kasus.foto_url ? (
          <Image
            src={kasus.foto_url}
            alt={`Foto dokumentasi makanan termoderasi di Kecamatan ${kasus.kecamatan}`}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-surface shadow-card">
              <VisualIcon className={cn("size-7", visual.iconColor)} aria-hidden="true" />
            </span>
            {kasus.kategori[0] && (
              <span className="rounded-full bg-surface/90 px-3 py-1 text-caption font-medium text-ink">
                {KATEGORI_LABEL[kasus.kategori[0]]}
              </span>
            )}
          </div>
        )}

        <div className="absolute top-3 left-3">
          <LevelBadge level={kasus.level} className="shadow-card" />
        </div>
      </div>

      {/* Konten kartu */}
      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="space-y-3">
          <div>
            {tampilNamaDapur ? (
              <h3 className="font-heading text-h3 font-semibold text-ink">
                {kasus.sppg_nama}
              </h3>
            ) : (
              <div className="space-y-0.5">
                <h3 className="font-heading text-h3 font-semibold text-ink">
                  Area Kec. {kasus.kecamatan}
                </h3>
                <p className="text-caption text-ink-muted">
                  Nama dapur disembunyikan sampai terverifikasi
                </p>
              </div>
            )}

            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-ink-muted">
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" aria-hidden="true" />
                Kec. {kasus.kecamatan}
              </span>
              <span className="inline-flex items-center gap-1">
                <School className="size-3.5" aria-hidden="true" />
                {kasus.jumlah_sekolah_terdampak} sekolah
              </span>
              <span className="inline-flex items-center gap-1">
                <FileText className="size-3.5" aria-hidden="true" />
                {kasus.jumlah_laporan} laporan
              </span>
              <span>· {formatWaktuRelatif(kasus.dibuka_at)}</span>
            </div>
          </div>

          <p className="text-label text-ink-muted">{getRingkasanDefault(kasus)}</p>

          {/* Ringkasan 3 langkah terakhir */}
          <ol
            aria-label="Ringkasan progres kasus"
            className="flex items-center gap-1.5 text-caption"
          >
            {steps.map((step, idx) => (
              <li key={step.label} className="flex items-center gap-1.5">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium",
                    step.done
                      ? "bg-primary-soft text-primary"
                      : "border border-dashed border-line text-ink-muted",
                  )}
                >
                  {step.done ? (
                    <CircleCheck className="size-3" aria-hidden="true" />
                  ) : kasus.level === "terkonfirmasi" ? (
                    <FlaskConical className="size-3" aria-hidden="true" />
                  ) : (
                    <TriangleAlert className="size-3" aria-hidden="true" />
                  )}
                  {step.label}
                </span>
                {idx < steps.length - 1 && (
                  <span className="text-ink-muted" aria-hidden="true">
                    →
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-3 border-t border-line pt-3">
          {kasus.jumlah_tanggapan > 0 && (
            <Badge tone="primary" icon={MessageSquare}>
              Dapur sudah menanggapi
            </Badge>
          )}

          <div className="flex items-center justify-between gap-2">
            <Link
              href={`/kasus/${kasus.id}`}
              className="inline-flex min-h-11 items-center gap-1.5 text-label font-semibold text-primary hover:underline"
            >
              Lihat detail kasus
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            {tampilNamaDapur && kasus.sppg_id && (
              <Link
                href={`/sppg/${kasus.sppg_id}`}
                className="inline-flex min-h-11 items-center text-caption font-medium text-ink-muted hover:text-ink hover:underline"
              >
                Profil dapur
              </Link>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
