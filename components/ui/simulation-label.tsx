import { FlaskRound } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Label wajib untuk semua data seed/demo dan integrasi simulasi
 * (OTP, NPSN, Puskesmas) — lihat AGENTS.md.
 */
export function SimulationLabel({
  className,
  children = "Data simulasi OmpiCare",
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-dashed border-signal px-2 py-0.5",
        "text-caption font-medium text-signal-text",
        className,
      )}
    >
      <FlaskRound className="size-3" aria-hidden="true" />
      {children}
    </span>
  );
}
