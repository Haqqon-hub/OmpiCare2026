import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

const LANGKAH = ["Sekolah", "Kejadian", "Kirim"];

/** Indikator langkah "1 Sekolah · 2 Kejadian · 3 Kirim" (DESIGN.md §4.4). */
export function StepIndicator({ current }: { current: number }) {
  return (
    <nav aria-label="Langkah laporan">
      <ol className="flex items-center gap-2">
        {LANGKAH.map((label, idx) => {
          const nomor = idx + 1;
          const selesai = nomor < current;
          const aktif = nomor === current;
          return (
            <li key={label} className="flex flex-1 items-center gap-2">
              <div
                aria-current={aktif ? "step" : undefined}
                className="flex min-w-0 items-center gap-2"
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-full text-label font-semibold",
                    selesai && "bg-primary text-white",
                    aktif && "bg-primary-soft text-primary ring-2 ring-primary",
                    !selesai && !aktif && "bg-canvas text-ink-muted border border-line",
                  )}
                >
                  {selesai ? <Check className="size-4" aria-hidden="true" /> : nomor}
                </span>
                <span
                  className={cn(
                    "truncate text-label",
                    aktif ? "font-semibold text-ink" : "text-ink-muted",
                  )}
                >
                  {label}
                  {selesai && <span className="sr-only"> (selesai)</span>}
                </span>
              </div>
              {idx < LANGKAH.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cn("h-0.5 flex-1 rounded-full", selesai ? "bg-primary" : "bg-line")}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
