import { CircleCheck, FlaskConical, Radar, ShieldCheck, TriangleAlert } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Level status kasus. Nilai string disamakan dengan enum di docs/DATABASE.md
 * — kalau nama enum dari backend berbeda, cukup ubah di sini.
 */
export type Level = "aman" | "sinyal" | "waspada" | "terkonfirmasi" | "selesai";

type LevelStyle = {
  label: string;
  icon: LucideIcon;
  className: string;
};

/** Status selalu ikon + teks + warna (tidak boleh warna saja). */
export const LEVEL_STYLES: Record<Level, LevelStyle> = {
  aman: { label: "Aman", icon: ShieldCheck, className: "bg-primary-soft text-primary" },
  sinyal: { label: "Sedang dicek", icon: Radar, className: "bg-signal-soft text-signal-text" },
  waspada: { label: "Waspada", icon: TriangleAlert, className: "bg-warning-soft text-warning" },
  terkonfirmasi: {
    label: "Terkonfirmasi lab",
    icon: FlaskConical,
    className: "bg-danger-soft text-danger",
  },
  selesai: {
    label: "Ditindaklanjuti",
    icon: CircleCheck,
    className: "bg-primary-soft text-primary",
  },
};

type BadgeTone = "neutral" | "primary" | "warning" | "danger" | "signal";

const tones: Record<BadgeTone, string> = {
  neutral: "bg-canvas text-ink-muted border border-line",
  primary: "bg-primary-soft text-primary",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  signal: "bg-signal-soft text-signal-text",
};

const badgeBase =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-medium whitespace-nowrap";

type BadgeProps = React.ComponentProps<"span"> & {
  tone?: BadgeTone;
  icon?: LucideIcon;
};

/** Badge umum, misal "SLHS Aktif s.d. Mar 2027". */
export function Badge({ tone = "neutral", icon: Icon, className, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeBase, tones[tone], className)} {...props}>
      {Icon && <Icon className="size-3.5 shrink-0" aria-hidden="true" />}
      {children}
    </span>
  );
}

type LevelBadgeProps = Omit<React.ComponentProps<"span">, "children"> & {
  level: Level;
};

/** Badge level kasus sesuai DESIGN.md (Aman, Sedang dicek, Waspada, dst.). */
export function LevelBadge({ level, className, ...props }: LevelBadgeProps) {
  const { label, icon: Icon, className: levelClass } = LEVEL_STYLES[level];
  return (
    <span className={cn(badgeBase, levelClass, className)} {...props}>
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}
