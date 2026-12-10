"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Building2, ClipboardCheck, Search, X } from "lucide-react";
import type { SekolahSearchItem } from "@/lib/beranda-types";
import { formatSlhsLabel, labelSkorKepercayaan } from "@/lib/format";
import { Badge, Card, LevelBadge, buttonVariants } from "@/components/ui";
import { cn } from "@/lib/cn";

type CekDapurSearchProps = {
  initialSekolah: SekolahSearchItem[];
};

export function CekDapurSearch({ initialSekolah }: CekDapurSearchProps) {
  const inputId = useId();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SekolahSearchItem[]>(initialSekolah.slice(0, 6));
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selected, setSelected] = useState<SekolahSearchItem | null>(null);

  // Tutup dropdown saat klik di luar
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Pencarian dengan debounce ke /api/sekolah, fallback ke initialSekolah jika offline/tanpa env
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(initialSekolah.slice(0, 6));
      setLoading(false);
      return;
    }

    const lower = trimmed.toLowerCase();
    const localFiltered = initialSekolah.filter(
      (s) =>
        s.nama.toLowerCase().includes(lower) ||
        s.kecamatan.toLowerCase().includes(lower) ||
        s.npsn.toLowerCase().includes(lower),
    );
    setResults(localFiltered.slice(0, 6));

    if (trimmed.length < 2) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/sekolah?q=${encodeURIComponent(trimmed)}&limit=8`,
          { signal: controller.signal },
        );
        if (res.ok) {
          const json = (await res.json()) as { data?: SekolahSearchItem[] };
          if (Array.isArray(json.data) && json.data.length > 0) {
            setResults(json.data);
          }
        }
      } catch {
        // Tetap gunakan hasil filter lokal
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, initialSekolah]);

  function handleSelect(item: SekolahSearchItem) {
    setSelected(item);
    setQuery(item.nama);
    setOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setOpen(true);
      return;
    }
    if (!open) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1 < results.length ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 >= 0 ? prev - 1 : results.length - 1));
    } else if (e.key === "Enter" && activeIndex >= 0 && results[activeIndex]) {
      e.preventDefault();
      handleSelect(results[activeIndex]);
    } else if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  const sppg = selected?.sppg_ringkas ?? null;

  return (
    <div ref={containerRef} className="w-full max-w-xl space-y-3">
      <div className="space-y-1.5">
        <label htmlFor={inputId} className="block text-label font-medium text-ink">
          Cek dapur sekolahku
        </label>

        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            id={inputId}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={
              open && activeIndex >= 0 && results[activeIndex]
                ? `${listboxId}-opt-${results[activeIndex].id}`
                : undefined
            }
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setActiveIndex(-1);
              if (selected && e.target.value !== selected.nama) {
                setSelected(null);
              }
            }}
            onKeyDown={handleKeyDown}
            placeholder="Ketik nama sekolah, kecamatan, atau NPSN…"
            className={cn(
              "h-12 w-full rounded-xl border border-line bg-surface pr-11 pl-10 text-body text-ink",
              "placeholder:text-ink-muted/70 transition-colors",
              "focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30",
            )}
          />
          {query && (
            <button
              type="button"
              aria-label="Hapus pencarian sekolah"
              onClick={() => {
                setQuery("");
                setSelected(null);
                setOpen(true);
                setActiveIndex(-1);
              }}
              className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}

          {open && (
            <ul
              id={listboxId}
              role="listbox"
              aria-label="Daftar sekolah"
              className="absolute z-30 mt-2 max-h-64 w-full overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-modal"
            >
              {loading && results.length === 0 ? (
                <li className="px-3 py-3 text-label text-ink-muted">Mencari sekolah…</li>
              ) : results.length === 0 ? (
                <li className="px-3 py-3 text-label text-ink-muted">
                  Sekolah tidak ditemukan. Coba kata kunci lain atau kecamatan.
                </li>
              ) : (
                results.map((item, idx) => (
                  <li
                    key={item.id}
                    id={`${listboxId}-opt-${item.id}`}
                    role="option"
                    aria-selected={selected?.id === item.id}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelect(item)}
                      className={cn(
                        "flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors",
                        idx === activeIndex
                          ? "bg-primary-soft text-ink"
                          : "hover:bg-canvas",
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-label font-medium text-ink">{item.nama}</p>
                        <p className="truncate text-caption text-ink-muted">
                          {item.jenjang} · Kec. {item.kecamatan} · NPSN {item.npsn}
                        </p>
                      </div>
                      <ArrowRight
                        className="size-4 shrink-0 text-ink-muted"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      </div>

      {selected && (
        <Card className="space-y-4 border-primary/30 bg-surface p-4 md:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-caption font-medium text-ink-muted">
                {selected.jenjang} · Kec. {selected.kecamatan}
              </p>
              <p className="font-heading text-h3 font-semibold text-ink">{selected.nama}</p>
            </div>
            {sppg?.level_saat_ini && <LevelBadge level={sppg.level_saat_ini} />}
          </div>

          {sppg ? (
            <div className="space-y-3 rounded-xl border border-line bg-canvas p-3.5">
              <div className="flex items-start gap-2.5">
                <Building2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-caption text-ink-muted">Dapur SPPG yang melayani</p>
                  <p className="text-label font-semibold text-ink">{sppg.nama}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  tone={sppg.slhs_status === "aktif" ? "primary" : "warning"}
                  icon={ClipboardCheck}
                >
                  {formatSlhsLabel(sppg.slhs_status)}
                </Badge>
                <Badge tone="neutral">
                  Skor kepercayaan: {sppg.skor_kepercayaan} ·{" "}
                  {labelSkorKepercayaan(sppg.skor_kepercayaan)}
                </Badge>
              </div>
            </div>
          ) : (
            <p className="text-label text-ink-muted">
              Data dapur SPPG untuk sekolah ini belum tertaut di sistem.
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            {sppg && (
              <Link
                href={`/sppg/${sppg.id}`}
                className={buttonVariants({ variant: "primary", size: "md" })}
              >
                Lihat profil dapur
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            )}
            <Link
              href={`/lapor?sekolahId=${encodeURIComponent(selected.id)}`}
              className={buttonVariants({ variant: "secondary", size: "md" })}
            >
              Lapor dari sekolah ini
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}
