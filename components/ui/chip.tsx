import { Check } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

type ChipTone = "primary" | "danger" | "warning";

const toneSelected: Record<ChipTone, string> = {
  primary: "border-primary bg-primary-soft text-primary",
  danger: "border-danger bg-danger-soft text-danger",
  warning: "border-warning bg-warning-soft text-warning",
};

type ChipProps = Omit<React.ComponentProps<"button">, "type"> & {
  selected: boolean;
  tone?: ChipTone;
  icon?: LucideIcon;
};

/**
 * Visual chip yang bisa dipilih (toggle). Status terpilih ditandai ikon centang + warna + aria-pressed,
 * jadi tidak bergantung pada warna saja.
 */
export function Chip({
  selected,
  tone = "primary",
  icon: Icon,
  className,
  children,
  ...props
}: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-label font-medium transition-colors",
        "disabled:cursor-not-allowed disabled:opacity-50",
        selected
          ? toneSelected[tone]
          : "border-line bg-surface text-ink hover:border-ink-muted/40 hover:bg-canvas",
        className,
      )}
      {...props}
    >
      {selected ? (
        <Check className="size-4 shrink-0" aria-hidden="true" />
      ) : (
        Icon && <Icon className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
      )}
      {children}
    </button>
  );
}
