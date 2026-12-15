import Link from "next/link";
import { HelpCircle } from "lucide-react";
import { cn } from "@/lib/cn";

type TrustRingProps = {
  score: number;
  label: "Baik" | "Cukup" | "Perlu perhatian";
};

/**
 * Ring progress skor kepercayaan (0–100) sesuai DESIGN.md §4.6:
 * - Warna dekoratif ring: >= 80 hijau (#10B981), 60–79 oranye (#F97316), < 60 merah (#EF4444)
 * - Warna teks skor & label tetap memenuhi kontras WCAG AA
 * - Selalu disertai tautan "Bagaimana skor dihitung?" ke /metodologi
 */
export function TrustRing({ score, label }: TrustRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const ringStroke =
    clamped >= 80 ? "#10B981" : clamped >= 60 ? "#F97316" : "#EF4444";
  const labelColor =
    clamped >= 80
      ? "text-primary"
      : clamped >= 60
        ? "text-warning"
        : "text-danger";

  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-canvas p-4 text-center sm:min-w-[200px]">
      <div className="relative grid size-28 place-items-center">
        <svg
          viewBox="0 0 108 108"
          className="size-28 -rotate-90"
          role="img"
          aria-label={`Skor kepercayaan ${clamped} dari 100, kategori ${label}`}
        >
          <circle
            cx="54"
            cy="54"
            r={radius}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="10"
          />
          <circle
            cx="54"
            cy="54"
            r={radius}
            fill="none"
            stroke={ringStroke}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-heading text-stat font-bold leading-none tabular-nums text-ink">
            {clamped}
          </span>
          <span className="mt-1 text-caption font-medium text-ink-muted">
            dari 100
          </span>
        </div>
      </div>

      <p className={cn("text-label font-semibold", labelColor)}>
        {clamped} · {label}
      </p>

      <Link
        href="/metodologi"
        className="inline-flex min-h-11 items-center gap-1 text-caption font-medium text-primary hover:underline"
      >
        <HelpCircle className="size-3.5 shrink-0" aria-hidden="true" />
        Bagaimana skor dihitung?
      </Link>
    </div>
  );
}
