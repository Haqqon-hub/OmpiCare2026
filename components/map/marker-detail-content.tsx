"use client";

import Link from "next/link";
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  MapPin,
  Plus,
  School,
} from "lucide-react";
import type { PetaMarkerItem } from "@/lib/beranda-types";
import { formatSlhsLabel, labelSkorKepercayaan } from "@/lib/format";
import { Badge, LevelBadge, buttonVariants } from "@/components/ui";

type MarkerDetailContentProps = {
  marker: PetaMarkerItem | null;
};

/**
 * Detail penanda yang dipakai ulang pada side panel desktop dan bottom sheet mobile.
 * Menjaga aturan privasi: level 'sinyal' tidak pernah menampilkan nama dapur atau tautan profil SPPG.
 */
export function MarkerDetailContent({ marker }: MarkerDetailContentProps) {
  if (!marker) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
        <MapPin className="size-7 text-ink-muted" aria-hidden="true" />
        <p className="text-label font-medium text-ink">Pilih penanda di peta</p>
        <p className="text-caption text-ink-muted">
          Klik salah satu titik dapur atau area kecamatan untuk melihat detail statusnya.
        </p>
      </div>
    );
  }

  const isSinyal = marker.level === "sinyal";

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <LevelBadge level={marker.level} />

        {isSinyal ? (
          <div className="space-y-1.5">
            <h3 className="font-heading text-h3 font-semibold text-ink">
              Area Kec. {marker.kecamatan}
            </h3>
            <p className="text-label text-ink-muted">
              Sedang dalam pengecekan awal. Nama dapur disembunyikan sampai laporan
              terverifikasi.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            <h3 className="font-heading text-h3 font-semibold text-ink">
              {marker.sppg_nama}
            </h3>
            <p className="inline-flex items-center gap-1.5 text-label text-ink-muted">
              <MapPin className="size-4 shrink-0" aria-hidden="true" />
              Kec. {marker.kecamatan}
            </p>
          </div>
        )}

        {!isSinyal && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {marker.slhs_status && (
              <Badge
                tone={marker.slhs_status === "aktif" ? "primary" : "warning"}
                icon={ClipboardCheck}
              >
                {formatSlhsLabel(marker.slhs_status)}
              </Badge>
            )}
            {typeof marker.skor_kepercayaan === "number" && (
              <Badge tone="neutral">
                Skor {marker.skor_kepercayaan} ·{" "}
                {labelSkorKepercayaan(marker.skor_kepercayaan)}
              </Badge>
            )}
          </div>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-canvas p-3 text-caption">
        {!isSinyal && (
          <div>
            <dt className="text-ink-muted">Sekolah dilayani</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1 font-semibold text-ink tabular-nums">
              <School className="size-3.5 text-primary" aria-hidden="true" />
              {marker.jumlah_sekolah ?? 0} sekolah
            </dd>
          </div>
        )}

        {!isSinyal && typeof marker.skor_kepercayaan === "number" && (
          <div>
            <dt className="text-ink-muted">Skor kepercayaan</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1 font-semibold text-ink tabular-nums">
              <Building2 className="size-3.5 text-primary" aria-hidden="true" />
              {marker.skor_kepercayaan} / 100
            </dd>
          </div>
        )}

        {marker.kasus_id && (
          <div className={isSinyal ? "col-span-2" : "col-span-2 border-t border-line pt-2"}>
            <dt className="text-ink-muted">
              {isSinyal ? "Laporan masuk di area ini" : "Laporan kasus aktif"}
            </dt>
            <dd className="mt-0.5 font-semibold text-ink tabular-nums">
              {marker.jumlah_laporan_kasus ?? 0} laporan
            </dd>
          </div>
        )}
      </dl>

      <div className="flex flex-col gap-2">
        {!isSinyal && marker.sppg_id && (
          <Link
            href={`/sppg/${marker.sppg_id}`}
            className={buttonVariants({ variant: "primary", fullWidth: true })}
          >
            Lihat profil
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        )}

        {marker.kasus_id && (
          <Link
            href={`/kasus/${marker.kasus_id}`}
            className={buttonVariants({
              variant: isSinyal ? "primary" : "secondary",
              fullWidth: true,
            })}
          >
            Lihat detail kasus
            {isSinyal && <ArrowRight className="size-4" aria-hidden="true" />}
          </Link>
        )}

        <Link
          href="/lapor"
          className={buttonVariants({ variant: "ghost", fullWidth: true })}
        >
          <Plus className="size-4" aria-hidden="true" />
          Laporkan kejadian
        </Link>
      </div>
    </div>
  );
}
