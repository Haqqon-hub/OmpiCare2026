"use client";

import "leaflet/dist/leaflet.css";
import { Fragment, useEffect, useMemo } from "react";
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  TileLayer,
  useMap,
} from "react-leaflet";
import type { PetaMarkerItem } from "@/lib/beranda-types";
import { createShapeIcon } from "./map-icons";

export interface MapFocusTarget {
  lat: number;
  lng: number;
  zoom?: number;
  seq: number;
}

function MapFlyController({ focusTarget }: { focusTarget: MapFocusTarget | null }) {
  const map = useMap();

  useEffect(() => {
    if (!focusTarget) return;
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    map.flyTo([focusTarget.lat, focusTarget.lng], focusTarget.zoom ?? 14, {
      animate: !reduceMotion,
      duration: 0.6,
    });
  }, [focusTarget, map]);

  return null;
}

type PetaCanvasProps = {
  markers: PetaMarkerItem[];
  selectedId: string | null;
  focusTarget: MapFocusTarget | null;
  userLocation: { lat: number; lng: number } | null;
  onSelect: (marker: PetaMarkerItem) => void;
};

export default function PetaCanvas({
  markers,
  selectedId,
  focusTarget,
  userLocation,
  onSelect,
}: PetaCanvasProps) {
  const center = useMemo<[number, number]>(() => {
    if (markers.length === 0) return [-7.02, 110.42];
    const sumLat = markers.reduce((acc, m) => acc + m.lat, 0);
    const sumLng = markers.reduce((acc, m) => acc + m.lng, 0);
    return [sumLat / markers.length, sumLng / markers.length];
  }, [markers]);

  return (
    <div className="relative z-0 isolate h-[56vh] min-h-[380px] w-full overflow-hidden rounded-2xl border border-line bg-canvas lg:h-[560px]">
      <MapContainer
        center={center}
        zoom={12}
        scrollWheelZoom={true}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapFlyController focusTarget={focusTarget} />

        {userLocation && (
          <CircleMarker
            center={[userLocation.lat, userLocation.lng]}
            radius={8}
            pathOptions={{
              color: "#1D4ED8",
              weight: 2,
              fillColor: "#3B82F6",
              fillOpacity: 0.85,
            }}
          />
        )}

        {markers.map((m) => (
          <Fragment key={m.marker_id}>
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
                click: () => onSelect(m),
              }}
            />
          </Fragment>
        ))}
      </MapContainer>
    </div>
  );
}
