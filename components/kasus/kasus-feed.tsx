"use client";

import { useState } from "react";
import Link from "next/link";
import { HeartHandshake, MapPin, ShieldCheck } from "lucide-react";
import type { ApresiasiItem, KasusPublikItem } from "@/lib/beranda-types";
import { KATEGORI_LABEL, formatWaktuRelatif } from "@/lib/format";
import { Badge, Card, buttonVariants } from "@/components/ui";
import { cn } from "@/lib/cn";
import { KasusCard } from "./kasus-card";

type FeedTab = "aktif" | "selesai" | "apresiasi";

export function KasusFeed({
  kasusList,
  apresiasiList,
}: {
  kasusList: KasusPublikItem[];
  apresiasiList: ApresiasiItem[];
}) {
  const [tab, setTab] = useState<FeedTab>("aktif");

  const kasusAktif = kasusList.filter((k) =>
    ["sinyal", "waspada", "terkonfirmasi"].includes(k.level),
  );
  const kasusSelesai = kasusList.filter((k) => k.level === "selesai");

  const tabs: Array<{ id: FeedTab; label: string; count: number }> = [
    { id: "aktif", label: "Kasus aktif", count: kasusAktif.length },
    { id: "selesai", label: "Selesai", count: kasusSelesai.length },
    { id: "apresiasi", label: "Apresiasi", count: apresiasiList.length },
  ];

  return (
    <section aria-labelledby="heading-feed" className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 id="heading-feed" className="text-h2 font-bold">
            Pantauan Kasus &amp; Apresiasi Publik
          </h2>
          <p className="text-label text-ink-muted">
            Laporan dikelompokkan per dapur agar adil, terverifikasi, dan tidak mengulang
            keluhan serupa.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter feed kasus"
          className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-line bg-surface p-1.5"
        >
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-label font-medium transition-colors",
                  active
                    ? "bg-primary text-white"
                    : "text-ink-muted hover:bg-canvas hover:text-ink",
                )}
              >
                {item.label}
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-caption tabular-nums",
                    active ? "bg-white/20 text-white" : "bg-canvas text-ink-muted",
                  )}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {tab === "aktif" && (
        <div role="tabpanel" aria-label="Kasus aktif">
          {kasusAktif.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 md:gap-6">
              {kasusAktif.map((kasus) => (
                <KasusCard key={kasus.id} kasus={kasus} />
              ))}
            </div>
          ) : (
            <Card className="flex flex-col items-center gap-3 py-12 text-center">
              <span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary">
                <ShieldCheck className="size-6" aria-hidden="true" />
              </span>
              <p className="font-heading text-h3 font-semibold text-ink">
                Belum ada kasus aktif saat ini.
              </p>
              <p className="max-w-md text-label text-ink-muted">
                Seluruh dapur SPPG yang terpantau dalam kondisi aman. Kamu tetap bisa mengirim
                apresiasi untuk menu yang baik.
              </p>
            </Card>
          )}
        </div>
      )}

      {tab === "selesai" && (
        <div role="tabpanel" aria-label="Kasus selesai">
          {kasusSelesai.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 md:gap-6">
              {kasusSelesai.map((kasus) => (
                <KasusCard key={kasus.id} kasus={kasus} />
              ))}
            </div>
          ) : (
            <Card className="flex flex-col items-center gap-3 py-12 text-center">
              <span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary">
                <ShieldCheck className="size-6" aria-hidden="true" />
              </span>
              <p className="font-heading text-h3 font-semibold text-ink">
                Belum ada kasus selesai yang diarsipkan.
              </p>
              <p className="max-w-md text-label text-ink-muted">
                Riwayat kasus yang sudah ditindaklanjuti atau selesai uji lab akan muncul di sini.
              </p>
            </Card>
          )}
        </div>
      )}

      {tab === "apresiasi" && (
        <div role="tabpanel" aria-label="Apresiasi publik">
          {apresiasiList.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 md:gap-6">
              {apresiasiList.map((item) => (
                <Card key={item.id} className="flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="primary" icon={HeartHandshake}>
                        Apresiasi
                      </Badge>
                      {item.kategori[0] && (
                        <Badge tone="neutral">{KATEGORI_LABEL[item.kategori[0]]}</Badge>
                      )}
                    </div>
                    <blockquote className="text-body font-medium text-ink">
                      &ldquo;{item.kutipan}&rdquo;
                    </blockquote>
                  </div>

                  <div className="space-y-1 border-t border-line pt-3 text-caption text-ink-muted">
                    {item.sppg_nama && (
                      <p className="font-medium text-ink">{item.sppg_nama}</p>
                    )}
                    <p className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5" aria-hidden="true" />
                      {item.kecamatan ? `Kec. ${item.kecamatan}` : "Sekolah terverifikasi"} ·{" "}
                      {formatWaktuRelatif(item.waktu)}
                    </p>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="flex flex-col items-center gap-3 py-12 text-center">
              <span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary">
                <HeartHandshake className="size-6" aria-hidden="true" />
              </span>
              <p className="font-heading text-h3 font-semibold text-ink">
                Belum ada laporan apresiasi terbaru.
              </p>
              <p className="max-w-md text-label text-ink-muted">
                Bagikan catatan positif bila menu MBG hari ini enak, segar, dan bersih untuk
                meningkatkan skor kepercayaan dapur.
              </p>
              <Link
                href="/lapor?tingkat=apresiasi"
                className={buttonVariants({ variant: "primary" })}
              >
                Kirim apresiasi
              </Link>
            </Card>
          )}
        </div>
      )}
    </section>
  );
}
