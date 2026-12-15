"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SppgTrenMingguItem } from "@/lib/sppg-types";
import { Skeleton } from "@/components/ui";

export function TrenChart({ data }: { data: SppgTrenMingguItem[] }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const totalApresiasi = data.reduce((acc, d) => acc + d.apresiasi, 0);
  const totalKeluhan = data.reduce((acc, d) => acc + d.keluhan, 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-caption font-medium text-ink">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-3 rounded-sm bg-primary-accent"
          />
          Apresiasi ({totalApresiasi})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-3 rounded-sm bg-warning-accent"
          />
          Keluhan / Insiden ({totalKeluhan})
        </span>
      </div>

      {mounted ? (
        <div
          className="h-56 w-full"
          role="img"
          aria-label={`Grafik tren laporan 8 minggu terakhir: ${totalApresiasi} apresiasi dan ${totalKeluhan} keluhan`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="minggu"
                tick={{ fontSize: 11, fill: "#475569" }}
                tickLine={false}
                axisLine={{ stroke: "#E2E8F0" }}
                interval="preserveStartEnd"
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "#475569" }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                cursor={{ fill: "#F1F5F9" }}
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  borderColor: "#E2E8F0",
                  borderRadius: "12px",
                  fontSize: "12px",
                }}
              />
              <Bar
                dataKey="apresiasi"
                name="Apresiasi"
                fill="#10B981"
                radius={[4, 4, 0, 0]}
                maxBarSize={22}
              />
              <Bar
                dataKey="keluhan"
                name="Keluhan"
                fill="#F97316"
                radius={[4, 4, 0, 0]}
                maxBarSize={22}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <Skeleton className="h-56 w-full rounded-xl" />
      )}

      <p className="text-caption text-ink-muted">
        Total 8 minggu terakhir: {totalApresiasi} apresiasi · {totalKeluhan} laporan
        keluhan.
      </p>
    </div>
  );
}
