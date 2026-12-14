"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/cn";

type NumberStepperProps = {
  id?: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** Label untuk screen reader, misal "Jumlah anak terdampak". */
  label: string;
  className?: string;
};

/** Stepper angka dengan tombol −/+ (target sentuh 44px) dan input yang bisa diketik. */
export function NumberStepper({
  id,
  value,
  onChange,
  min = 0,
  max = 9999,
  label,
  className,
}: NumberStepperProps) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "inline-flex items-center overflow-hidden rounded-xl border border-line bg-surface",
        className,
      )}
    >
      <button
        type="button"
        aria-label={`Kurangi ${label.toLowerCase()}`}
        onClick={() => onChange(clamp(value - 1))}
        disabled={value <= min}
        className="grid size-11 place-items-center text-ink transition-colors hover:bg-canvas disabled:opacity-40"
      >
        <Minus className="size-4" aria-hidden="true" />
      </button>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        aria-label={label}
        onChange={(e) => {
          const n = Number.parseInt(e.target.value, 10);
          onChange(Number.isNaN(n) ? min : clamp(n));
        }}
        className="h-11 w-16 border-x border-line bg-surface text-center text-body font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary/30 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        type="button"
        aria-label={`Tambah ${label.toLowerCase()}`}
        onClick={() => onChange(clamp(value + 1))}
        disabled={value >= max}
        className="grid size-11 place-items-center text-ink transition-colors hover:bg-canvas disabled:opacity-40"
      >
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
