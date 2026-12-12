"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { KODE_LACAK_REGEX } from "@/lib/lacak-types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui";

type LacakSearchFormProps = {
  initialKode?: string;
  compact?: boolean;
};

export function LacakSearchForm({
  initialKode = "",
  compact = false,
}: LacakSearchFormProps) {
  const router = useRouter();
  const inputId = useId();
  const errorId = useId();

  const [kode, setKode] = useState(initialKode.toUpperCase());
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const normalized = kode.trim().toUpperCase();

    if (!normalized) {
      setError("Masukkan kode lacak terlebih dahulu (contoh: CD-2612-0142).");
      return;
    }

    if (!KODE_LACAK_REGEX.test(normalized)) {
      setError(
        "Format kode tidak sesuai. Gunakan format CD-YYMM-XXXX, misalnya CD-2612-0142.",
      );
      return;
    }

    setError(null);
    router.push(`/lacak/${encodeURIComponent(normalized)}`);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-2.5">
      <label
        htmlFor={inputId}
        className={cn(
          "block font-medium text-ink",
          compact ? "text-label" : "text-body font-semibold",
        )}
      >
        {compact ? "Lacak kode laporan lain" : "Masukkan kode lacak laporan"}
      </label>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            id={inputId}
            type="text"
            value={kode}
            onChange={(e) => {
              setKode(e.target.value.toUpperCase());
              if (error) setError(null);
            }}
            placeholder="CD-2612-0142"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? errorId : undefined}
            className={cn(
              "h-11 w-full rounded-xl border bg-surface pr-10 pl-10 font-mono text-body uppercase tracking-wider text-ink placeholder:text-ink-muted/60",
              "focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30",
              error ? "border-danger focus:border-danger focus:ring-danger/25" : "border-line",
            )}
          />
          {kode && (
            <button
              type="button"
              aria-label="Hapus kode lacak"
              onClick={() => {
                setKode("");
                setError(null);
              }}
              className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <Button
          type="submit"
          variant="primary"
          size={compact ? "md" : "md"}
          className="shrink-0"
        >
          Lacak laporan
        </Button>
      </div>

      {error ? (
        <p id={errorId} role="alert" className="text-caption font-medium text-danger">
          {error}
        </p>
      ) : (
        !compact && (
          <p className="text-caption text-ink-muted">
            Kode lacak diberikan setelah kamu mengirim laporan (contoh: CD-2612-0142).
          </p>
        )
      )}
    </form>
  );
}
