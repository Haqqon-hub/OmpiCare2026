"use client";

import dynamic from "next/dynamic";
import type { PetaMarkerItem } from "@/lib/beranda-types";
import { Card, Skeleton } from "@/components/ui";
import { MapLegend } from "./map-legend";

const MonitoringMap = dynamic(() => import("./monitoring-map"), {
  ssr: false,
  loading: () => (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Skeleton className="h-[340px] rounded-2xl lg:col-span-2 md:h-[400px]" />
      <Card className="space-y-4">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-7 w-3/4" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-11 w-full" />
      </Card>
    </div>
  ),
});

export function MapView({
  markers,
  heightClass,
}: {
  markers: PetaMarkerItem[];
  heightClass?: string;
}) {
  return (
    <div className="space-y-3">
      <MonitoringMap markers={markers} heightClass={heightClass} />
      <MapLegend />
    </div>
  );
}
