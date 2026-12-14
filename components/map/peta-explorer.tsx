"use client";

import { useId, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  FlaskConical,
  LocateFixed,
  MapPin,
  Radar,
  Search,
  ShieldCheck,
  TriangleAlert,
  X,
} from "lucide-react";
import type { PetaMarkerItem } from "@/lib/beranda-types";
import type { PetaPageData } from "@/lib/server/peta-data";
import { cn } from "@/lib/cn";
import {
  Button,
  Card,
  Chip,
  LevelBadge,
  Sheet,
  Skeleton,
} from "@/components/ui";
import { MapLegend } from "./map-legend";
import { MarkerDetailContent } from "./marker-detail-content";
import type { MapFocusTarget } from "./peta-canvas";

const PetaCanvas = dynamic(() => import("./peta-canvas"), {
  ssr: false,
  loading: () => (
    <Skeleton className="h-[56vh] min-h-[380px] w-full rounded-2xl lg:h-[560px]" />
  ),
});

type FilterLevel = "semua" | "waspada" | "terkonfirmasi" | "sinyal" | "aman";

const VALID_LEVELS: FilterLevel[] = [
  "semua",
  "waspada",
  "terkonfirmasi",
  "sinyal",
  "aman",
];

type PetaExplorerProps = {
  data: PetaPageData;
  initialLevel?: string;
  initialKecamatan?: string;
};

function parseInitialLevel(raw?: string): FilterLevel {
  const norm = raw?.trim().toLowerCase() as FilterLevel | undefined;
  return norm && VALID_LEVELS.includes(norm) ? norm : "semua";
}

export function PetaExplorer({
  data,
  initialLevel,
  initialKecamatan,
}: PetaExplorerProps) {
  const searchId = useId();
  const kecamatanId = useId();
  const flySeqRef = useRef(0);

  const [levelFilter, setLevelFilter] = useState<FilterLevel>(() =>
    parseInitialLevel(initialLevel),
  );
  const [kecamatanFilter, setKecamatanFilter] = useState<string>(() =>
    initialKecamatan && data.kecamatan_list.includes(initialKecamatan)
      ? initialKecamatan
      : "",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const priority = data.markers.find(
      (m) => m.level === "waspada" || m.level === "terkonfirmasi",
    );
    return priority?.marker_id ?? data.markers[0]?.marker_id ?? null;
  });
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [focusTarget, setFocusTarget] = useState<MapFocusTarget | null>(null);
  const [userLocation, setUserLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationMsg, setLocationMsg] = useState<string | null>(null);

  const filteredMarkers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return data.markers.filter((m) => {
      if (levelFilter !== "semua" && m.level !== levelFilter) return false;
      if (kecamatanFilter && m.kecamatan !== kecamatanFilter) return false;
      if (q) {
        const matchKec = m.kecamatan.toLowerCase().includes(q);
        // Level 'sinyal' tidak pernah boleh dicocokkan berdasarkan nama dapur
        const matchNama =
          m.level !== "sinyal" &&
          Boolean(m.sppg_nama?.toLowerCase().includes(q));
        if (!matchKec && !matchNama) return false;
      }
      return true;
    });
  }, [data.markers, levelFilter, kecamatanFilter, searchQuery]);

  const activeMarker = useMemo(() => {
    if (filteredMarkers.length === 0) return null;
    return (
      filteredMarkers.find((m) => m.marker_id === selectedId) ??
      filteredMarkers[0]
    );
  }, [filteredMarkers, selectedId]);

  const sheetMarker = useMemo(
    () => filteredMarkers.find((m) => m.marker_id === selectedId) ?? null,
    [filteredMarkers, selectedId],
  );

  function handleSelectMarker(marker: PetaMarkerItem, openSheetOnMobile: boolean) {
    setSelectedId(marker.marker_id);
    flySeqRef.current += 1;
    setFocusTarget({
      lat: marker.lat,
      lng: marker.lng,
      zoom: 14,
      seq: flySeqRef.current,
    });
    if (openSheetOnMobile) {
      setMobileSheetOpen(true);
    }
  }

  function handleResetFilter() {
    setLevelFilter("semua");
    setKecamatanFilter("");
    setSearchQuery("");
  }

  function handleLocateMe() {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setLocationMsg("Browser ini tidak mendukung akses lokasi.");
      return;
    }

    setLocating(true);
    setLocationMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserLocation(coords);
        flySeqRef.current += 1;
        setFocusTarget({ ...coords, zoom: 13, seq: flySeqRef.current });
        setLocating(false);
        setLocationMsg("Peta diarahkan ke lokasimu saat ini.");
      },
      () => {
        setLocating(false);
        setLocationMsg(
          "Izin lokasi tidak tersedia. Kamu tetap bisa mencari berdasarkan kecamatan.",
        );
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  }

  const filterChips: Array<{
    id: FilterLevel;
    label: string;
    count: number;
    tone: "primary" | "warning" | "danger";
    icon?: typeof TriangleAlert;
  }> = [
    {
      id: "semua",
      label: "Semua",
      count: data.ringkasan.semua,
      tone: "primary",
    },
    {
      id: "waspada",
      label: "Waspada",
      count: data.ringkasan.waspada,
      tone: "warning",
      icon: TriangleAlert,
    },
    {
      id: "terkonfirmasi",
      label: "Terkonfirmasi",
      count: data.ringkasan.terkonfirmasi,
      tone: "danger",
      icon: FlaskConical,
    },
    {
      id: "sinyal",
      label: "Sedang dicek",
      count: data.ringkasan.sinyal,
      tone: "primary",
      icon: Radar,
    },
    {
      id: "aman",
      label: "Aman",
      count: data.ringkasan.aman,
      tone: "primary",
      icon: ShieldCheck,
    },
  ];

  const hasFilter =
    levelFilter !== "semua" || kecamatanFilter !== "" || searchQuery.trim() !== "";

  return (
    <div className="space-y-5">
      {/* Bar filter: filter chips + pencarian + kecamatan + lokasi */}
      <Card className="space-y-4 p-4 md:p-5">
        <div
          role="group"
          aria-label="Filter status dapur"
          className="flex flex-wrap gap-2"
        >
          {filterChips.map((chip) => (
            <Chip
              key={chip.id}
              tone={chip.tone}
              icon={chip.icon}
              selected={levelFilter === chip.id}
              onClick={() => setLevelFilter(chip.id)}
            >
              <span>{chip.label}</span>
              <span className="tabular-nums opacity-80">({chip.count})</span>
            </Chip>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-6">
            <label htmlFor={searchId} className="sr-only">
              Cari nama dapur atau kecamatan
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id={searchId}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama dapur atau kecamatan…"
                className="h-11 w-full rounded-xl border border-line bg-surface pr-11 pl-10 text-body text-ink placeholder:text-ink-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Hapus pencarian"
                  onClick={() => setSearchQuery("")}
                  className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="md:col-span-3">
            <label htmlFor={kecamatanId} className="sr-only">
              Filter kecamatan
            </label>
            <select
              id={kecamatanId}
              value={kecamatanFilter}
              onChange={(e) => setKecamatanFilter(e.target.value)}
              className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-body text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="">Semua kecamatan</option>
              {data.kecamatan_list.map((kec) => (
                <option key={kec} value={kec}>
                  Kec. {kec}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <Button
              variant="secondary"
              fullWidth
              onClick={handleLocateMe}
              loading={locating}
            >
              {!locating && <LocateFixed className="size-4" aria-hidden="true" />}
              Lokasi saya
            </Button>
          </div>
        </div>

        {locationMsg && (
          <p className="text-caption text-ink-muted" aria-live="polite">
            {locationMsg}
          </p>
        )}
      </Card>

      {/* Area peta + side panel desktop + daftar & bottom sheet mobile */}
      {filteredMarkers.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary">
            <MapPin className="size-6" aria-hidden="true" />
          </span>
          <p className="font-heading text-h3 font-semibold text-ink">
            Tidak ada penanda yang cocok dengan filter saat ini.
          </p>
          <p className="max-w-md text-label text-ink-muted">
            Coba ubah kata kunci pencarian atau tampilkan kembali seluruh status dapur.
          </p>
          {hasFilter && (
            <Button variant="secondary" onClick={handleResetFilter}>
              Reset filter
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Kolom Peta + Legenda Permanen */}
          <div className="space-y-3 lg:col-span-8">
            <PetaCanvas
              markers={filteredMarkers}
              selectedId={activeMarker?.marker_id ?? null}
              focusTarget={focusTarget}
              userLocation={userLocation}
              onSelect={(m) => handleSelectMarker(m, true)}
            />
            <MapLegend />

            {/* Daftar titik versi mobile agar mudah ditap tanpa harus membidik pin kecil */}
            <Card className="space-y-3 p-4 lg:hidden">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-h3 font-semibold text-ink">
                  Titik terpantau ({filteredMarkers.length})
                </h2>
                <span className="text-caption text-ink-muted">Ketuk untuk detail</span>
              </div>
              <ul className="divide-y divide-line">
                {filteredMarkers.map((m) => (
                  <li key={m.marker_id}>
                    <button
                      type="button"
                      onClick={() => handleSelectMarker(m, true)}
                      className="flex min-h-14 w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-canvas"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-label font-semibold text-ink">
                          {m.level === "sinyal"
                            ? `Area Kec. ${m.kecamatan}`
                            : m.sppg_nama}
                        </p>
                        <p className="truncate text-caption text-ink-muted">
                          Kec. {m.kecamatan}
                        </p>
                      </div>
                      <LevelBadge level={m.level} />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          {/* Side Panel Desktop (hidden pada < lg) */}
          <aside
            aria-label="Detail dan daftar titik peta"
            className="hidden lg:col-span-4 lg:flex lg:flex-col lg:gap-4"
          >
            <Card>
              <MarkerDetailContent marker={activeMarker} />
            </Card>

            <Card className="space-y-3 p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-h3 font-semibold text-ink">
                  Titik terpantau
                </h2>
                <span className="rounded-full bg-canvas px-2.5 py-0.5 text-caption font-medium tabular-nums text-ink-muted">
                  {filteredMarkers.length}
                </span>
              </div>

              <ul className="max-h-[260px] space-y-1.5 overflow-y-auto pr-1">
                {filteredMarkers.map((m) => {
                  const isSelected = activeMarker?.marker_id === m.marker_id;
                  return (
                    <li key={m.marker_id}>
                      <button
                        type="button"
                        onClick={() => handleSelectMarker(m, false)}
                        className={cn(
                          "flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors",
                          isSelected
                            ? "border-primary bg-primary-soft/60"
                            : "border-transparent hover:border-line hover:bg-canvas",
                        )}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-label font-medium text-ink">
                            {m.level === "sinyal"
                              ? `Area Kec. ${m.kecamatan}`
                              : m.sppg_nama}
                          </p>
                          <p className="truncate text-caption text-ink-muted">
                            Kec. {m.kecamatan}
                          </p>
                        </div>
                        <LevelBadge level={m.level} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </aside>
        </div>
      )}

      {/* Bottom Sheet khusus mobile saat pengguna mengetuk penanda/item */}
      <div className="lg:hidden">
        <Sheet
          open={mobileSheetOpen && Boolean(sheetMarker)}
          onClose={() => setMobileSheetOpen(false)}
          title={
            sheetMarker?.level === "sinyal"
              ? `Area Kec. ${sheetMarker.kecamatan}`
              : sheetMarker?.sppg_nama ?? "Detail Dapur SPPG"
          }
        >
          <MarkerDetailContent marker={sheetMarker} />
        </Sheet>
      </div>
    </div>
  );
}
