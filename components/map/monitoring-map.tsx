"use client";

import "leaflet/dist/leaflet.css";
import { useMemo, useState } from "react";
import Link from "next/link";
import L from "leaflet";
import { Circle, MapContainer, Marker, TileLayer } from "react-leaflet";
import { ArrowRight, Building2, MapPin, School, X } from "lucide-react";
import type { PetaMarkerItem } from "@/lib/beranda-types";
import { Card, LevelBadge, buttonVariants } from "@/components/ui";

function createShapeIcon(marker: PetaMarkerItem, selected: boolean): L.DivIcon {
  const ring = selected ? "filter: drop-shadow(0 0 4px rgba(15,23,42,0.45));" : "";
  const scale = selected ? 1.18 : 1;

  let svg = "";
  if (marker.bentuk_penanda === "lingkaran") {
    svg = `<circle cx="14" cy="14" r="9" fill="#10B981" stroke="#047857" stroke-width="2.5" />`;
  } else if (marker.bentuk_penanda === "belah_ketupat") {
    svg = `<polygon points="14,3 25,14 14,25 3,14" fill="#64748B" stroke="#334155" stroke-width="2" />`;
  } else if (marker.bentuk_penanda === "segitiga") {
    svg = `<polygon points="14,3 25,23 3,23" fill="#F97316" stroke="#C2410C" stroke-width="2.2" />`;
  } else {
    svg = `<polygon points="9,3 19,3 25,9 25,19 19,25 9,25 3,19 3,9" fill="#EF4444" stroke="#B91C1C" stroke-width="2.2" />`;
  }

  return L.divIcon({
    className: "ompicare-map-marker",
    html: `<div style="width:28px;height:28px;display:flex;align-items:center;justify-content:center;transform:scale(${scale});${ring}"><svg viewBox="0 0 28 28" width="28" height="28" xmlns="http://www.w3.org/2000/svg">${svg}</svg></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

type MonitoringMapProps = {
  markers: PetaMarkerItem[];
  heightClass?: string;
};

export default function MonitoringMap({
  markers,
  heightClass = "h-[340px] md:h-[400px]",
}: MonitoringMapProps) {
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const priority = markers.find(
      (m) => m.level === "waspada" || m.level === "terkonfirmasi",
    );
    return priority?.marker_id ?? markers[0]?.marker_id ?? null;
  });

  const center = useMemo<[number, number]>(() => {
    if (markers.length === 0) return [-7.02, 110.42];
    const sumLat = markers.reduce((acc, m) => acc + m.lat, 0);
    const sumLng = markers.reduce((acc, m) => acc + m.lng, 0);
    return [sumLat / markers.length, sumLng / markers.length];
  }, [markers]);

  const selected = useMemo(
    () => markers.find((m) => m.marker_id === selectedId) ?? null,
    [markers, selectedId],
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* isolate + z-0 mencegah pane Leaflet menutupi sticky header & bottom nav */}
      <div
        className={`relative z-0 isolate overflow-hidden rounded-2xl border border-line bg-canvas lg:col-span-2 ${heightClass}`}
      >
        <MapContainer
          center={center}
          zoom={12}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {markers.map((m) => (
            <span key={m.marker_id}>
              {m.level === "sinyal" && (
                <Circle
                  center={[m.lat, m.lng]}
                  radius={950}
                  pathOptions={{
                    color: "#64748B",
                    weight: 1.5,
                    dashArray: "4 4",
                    fillColor: "#64748B",
                    fillOpacity: 0.16,
                  }}
                />
              )}
              <Marker
                position={[m.lat, m.lng]}
                icon={createShapeIcon(m, m.marker_id === selectedId)}
                title={
                  m.level === "sinyal"
                    ? `Area Kec. ${m.kecamatan} — ${m.label_status}`
                    : `${m.sppg_nama ?? "Dapur SPPG"} — ${m.label_status}`
                }
                eventHandlers={{
                  click: () => setSelectedId(m.marker_id),
                }}
              />
            </span>
          ))}
        </MapContainer>
      </div>

      {/* Panel ringkas penanda terpilih */}
      <Card className="flex flex-col justify-between gap-4">
        {selected ? (
          <>
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <LevelBadge level={selected.level} />
                <button
                  type="button"
                  aria-label="Tutup detail penanda"
                  onClick={() => setSelectedId(null)}
                  className="grid size-8 place-items-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink lg:hidden"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>

              {selected.level === "sinyal" ? (
                <div className="space-y-1.5">
                  <h3 className="font-heading text-h3 font-semibold text-ink">
                    Area Kec. {selected.kecamatan}
                  </h3>
                  <p className="text-label text-ink-muted">
                    Sedang dalam pengecekan awal. Nama dapur disembunyikan sampai laporan
                    terverifikasi.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <h3 className="font-heading text-h3 font-semibold text-ink">
                    {selected.sppg_nama}
                  </h3>
                  <p className="inline-flex items-center gap-1.5 text-label text-ink-muted">
                    <MapPin className="size-4 shrink-0" aria-hidden="true" />
                    Kec. {selected.kecamatan}
                  </p>
                </div>
              )}

              <dl className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-canvas p-3 text-caption">
                {selected.level !== "sinyal" && (
                  <div>
                    <dt className="text-ink-muted">Sekolah dilayani</dt>
                    <dd className="mt-0.5 inline-flex items-center gap-1 font-semibold text-ink tabular-nums">
                      <School className="size-3.5 text-primary" aria-hidden="true" />
                      {selected.jumlah_sekolah ?? 0} sekolah
                    </dd>
                  </div>
                )}
                {selected.level !== "sinyal" &&
                  typeof selected.skor_kepercayaan === "number" && (
                    <div>
                      <dt className="text-ink-muted">Skor kepercayaan</dt>
                      <dd className="mt-0.5 inline-flex items-center gap-1 font-semibold text-ink tabular-nums">
                        <Building2 className="size-3.5 text-primary" aria-hidden="true" />
                        {selected.skor_kepercayaan} / 100
                      </dd>
                    </div>
                  )}
                {selected.kasus_id && (
                  <div className="col-span-2">
                    <dt className="text-ink-muted">Laporan masuk pada kasus ini</dt>
                    <dd className="mt-0.5 font-semibold text-ink tabular-nums">
                      {selected.jumlah_laporan_kasus ?? 0} laporan
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="flex flex-wrap gap-2">
              {selected.sppg_id && selected.level !== "sinyal" && (
                <Link
                  href={`/sppg/${selected.sppg_id}`}
                  className={buttonVariants({ variant: "primary", fullWidth: true })}
                >
                  Lihat profil dapur
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              )}
              {selected.kasus_id && (
                <Link
                  href={`/kasus/${selected.kasus_id}`}
                  className={buttonVariants({ variant: "secondary", fullWidth: true })}
                >
                  Lihat detail kasus
                </Link>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center">
            <MapPin className="size-7 text-ink-muted" aria-hidden="true" />
            <p className="text-label font-medium text-ink">Pilih penanda di peta</p>
            <p className="text-caption text-ink-muted">
              Klik salah satu titik dapur atau area kecamatan untuk melihat statusnya.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
