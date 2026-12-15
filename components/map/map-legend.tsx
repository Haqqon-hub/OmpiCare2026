import { cn } from "@/lib/cn";

const LEGEND_ITEMS = [
  {
    level: "aman",
    label: "Aman",
    shape: (
      <svg viewBox="0 0 18 18" className="size-4 shrink-0" aria-hidden="true">
        <circle cx="9" cy="9" r="6.5" fill="#10B981" stroke="#047857" strokeWidth="2" />
      </svg>
    ),
  },
  {
    level: "sinyal",
    label: "Sedang dicek (area)",
    shape: (
      <svg viewBox="0 0 18 18" className="size-4 shrink-0" aria-hidden="true">
        <polygon
          points="9,2 16,9 9,16 2,9"
          fill="#64748B"
          stroke="#334155"
          strokeWidth="1.75"
        />
      </svg>
    ),
  },
  {
    level: "waspada",
    label: "Waspada",
    shape: (
      <svg viewBox="0 0 18 18" className="size-4 shrink-0" aria-hidden="true">
        <polygon
          points="9,2 16,15 2,15"
          fill="#F97316"
          stroke="#C2410C"
          strokeWidth="1.75"
        />
      </svg>
    ),
  },
  {
    level: "terkonfirmasi",
    label: "Terkonfirmasi lab",
    shape: (
      <svg viewBox="0 0 18 18" className="size-4 shrink-0" aria-hidden="true">
        <polygon
          points="6,2 12,2 16,6 16,12 12,16 6,16 2,12 2,6"
          fill="#EF4444"
          stroke="#B91C1C"
          strokeWidth="1.75"
        />
      </svg>
    ),
  },
];

export function MapLegend({ className }: { className?: string }) {
  return (
    <div
      aria-label="Legenda peta pemantauan"
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-caption font-medium text-ink",
        className,
      )}
    >
      <span className="text-ink-muted">Legenda:</span>
      {LEGEND_ITEMS.map((item) => (
        <span key={item.level} className="inline-flex items-center gap-1.5">
          {item.shape}
          {item.label}
        </span>
      ))}
    </div>
  );
}
