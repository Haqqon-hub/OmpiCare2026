"use client";

import L from "leaflet";
import type { PetaMarkerItem } from "@/lib/beranda-types";

/**
 * Membuat penanda SVG dengan warna + bentuk berbeda per level agar ramah buta warna
 * (DESIGN.md §3B: lingkaran = aman, belah ketupat = sinyal, segitiga = waspada, segi delapan = terkonfirmasi).
 * Modul ini khusus client-side (impor hanya di dalam komponen peta dengan ssr: false).
 */
export function createShapeIcon(marker: PetaMarkerItem, selected: boolean): L.DivIcon {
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
