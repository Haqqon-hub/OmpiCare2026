"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CircleCheck,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import type { PeringatanItem } from "@/lib/sekolah-types";
import { formatTanggalWaktu } from "@/lib/format";
import { Badge, Button, Card, buttonVariants } from "@/components/ui";

type PeringatanBannerProps = {
  items: PeringatanItem[];
  pesanStandar: string;
  modeSimulasiLokal: boolean;
  canMarkChecked: boolean;
  onMarkedChecked: (id: string, diperiksaAt: string) => void;
};

/**
 * Banner Peringatan Antar-Sekolah sesuai DESIGN.md §4.7:
 * - Latar bg-warning-soft, ikon alert-triangle, TANPA animasi berkedip
 * - Tombol [Tandai sudah diperiksa] dan [Lihat detail]
 */
export function PeringatanBanner({
  items,
  pesanStandar,
  modeSimulasiLokal,
  canMarkChecked,
  onMarkedChecked,
}: PeringatanBannerProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const aktif = items.filter((item) => item.diperiksa_at === null);
  const riwayat = items.filter((item) => item.diperiksa_at !== null);

  async function handleTandaiDiperiksa(item: PeringatanItem) {
    setErrorMsg(null);

    if (modeSimulasiLokal) {
      onMarkedChecked(item.id, new Date().toISOString());
      return;
    }

    setBusyId(item.id);
    try {
      const res = await fetch(
        `/api/peringatan/${encodeURIComponent(item.id)}/diperiksa`,
        { method: "POST" },
      );
      const json = (await res.json()) as {
        diperiksa_at?: string;
        error?: { message?: string };
      };

      if (!res.ok) {
        setErrorMsg(
          json.error?.message ?? "Gagal menandai peringatan sudah diperiksa.",
        );
        return;
      }

      onMarkedChecked(
        item.id,
        json.diperiksa_at ?? new Date().toISOString(),
      );
    } catch {
      setErrorMsg(
        "Koneksi terputus saat memperbarui status pemeriksaan. Silakan coba lagi.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-labelledby="heading-peringatan" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="heading-peringatan" className="text-h2 font-bold text-ink">
          Peringatan Antar-Sekolah
        </h2>
        {aktif.length > 0 && (
          <Badge tone="warning" icon={TriangleAlert}>
            {aktif.length} perlu pemeriksaan
          </Badge>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger-soft p-3.5 text-label text-danger"
        >
          {errorMsg}
        </div>
      )}

      {aktif.length > 0 ? (
        <div className="space-y-3">
          {aktif.map((item) => {
            const isPublicKasus =
              item.kasus_level !== null &&
              ["sinyal", "waspada", "terkonfirmasi", "selesai"].includes(
                item.kasus_level,
              );

            return (
              <div
                key={item.id}
                role="region"
                aria-label="Peringatan kewaspadaan menu hari ini"
                className="rounded-2xl border border-warning/30 bg-warning-soft p-5 shadow-card"
              >
                <div className="flex items-start gap-3">
                  <TriangleAlert
                    className="mt-0.5 size-6 shrink-0 text-warning"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-heading text-h3 font-semibold text-warning">
                          Waspada untuk menu hari ini
                        </h3>
                        <span className="text-caption tabular-nums text-warning">
                          Dikirim {formatTanggalWaktu(item.dikirim_at)}
                        </span>
                      </div>
                      <p className="text-body text-ink">{pesanStandar}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {canMarkChecked && (
                        <Button
                          variant="primary"
                          loading={busyId === item.id}
                          onClick={() => handleTandaiDiperiksa(item)}
                        >
                          <CircleCheck className="size-4" aria-hidden="true" />
                          Tandai sudah diperiksa
                        </Button>
                      )}

                      {isPublicKasus && (
                        <Link
                          href={`/kasus/${item.kasus_id}`}
                          className={buttonVariants({ variant: "secondary" })}
                        >
                          Lihat detail
                          <ArrowRight className="size-4" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-label font-semibold text-ink">
              Tidak ada peringatan aktif untuk menu hari ini.
            </p>
            <p className="text-caption text-ink-muted">
              Bapak/Ibu tetap dapat melaporkan kondisi makanan kapan saja bila ada
              keluhan.
            </p>
          </div>
        </Card>
      )}

      {riwayat.length > 0 && (
        <Card className="space-y-3 p-4 md:p-5">
          <h3 className="text-label font-semibold text-ink">
            Riwayat peringatan diperiksa ({riwayat.length})
          </h3>
          <ul className="divide-y divide-line">
            {riwayat.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="primary" icon={CircleCheck}>
                      Sudah diperiksa ·{" "}
                      {formatTanggalWaktu(item.diperiksa_at!)}
                    </Badge>
                  </div>
                  <p className="text-caption text-ink-muted">
                    Peringatan dikirim {formatTanggalWaktu(item.dikirim_at)}
                  </p>
                </div>

                {item.kasus_level &&
                  ["sinyal", "waspada", "terkonfirmasi", "selesai"].includes(
                    item.kasus_level,
                  ) && (
                    <Link
                      href={`/kasus/${item.kasus_id}`}
                      className="inline-flex min-h-11 items-center gap-1 text-caption font-semibold text-primary hover:underline"
                    >
                      Lihat detail kasus
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}
