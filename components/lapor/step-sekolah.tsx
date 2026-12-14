"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { Building2, Check, LoaderCircle, LocateFixed, Lock, School, Search, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui";
import { jarakKm, type LokasiPelapor, type SekolahLapor } from "./lapor-types";

type StepSekolahProps = {
  daftarSekolah: SekolahLapor[];
  sekolah: SekolahLapor | null;
  lokasi: LokasiPelapor | null;
  error?: string;
  onPilih: (sekolah: SekolahLapor | null) => void;
  onLokasi: (lokasi: LokasiPelapor | null) => void;
};

type StatusLokasi = "idle" | "mencari" | "berhasil" | "ditolak" | "tidak_didukung";

export function StepSekolah({
  daftarSekolah,
  sekolah,
  lokasi,
  error,
  onPilih,
  onLokasi,
}: StepSekolahProps) {
  const inputId = useId();
  const errorId = useId();
  const [query, setQuery] = useState("");
  const [statusLokasi, setStatusLokasi] = useState<StatusLokasi>(lokasi ? "berhasil" : "idle");
  const [hasilServer, setHasilServer] = useState<SekolahLapor[] | null>(null);

  // Hasil pencarian: filter lokal dulu supaya instan, lalu diperkaya dari /api/sekolah bila tersedia
  const hasilLokal = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = daftarSekolah;
    if (q) {
      list = list.filter(
        (s) =>
          s.nama.toLowerCase().includes(q) ||
          s.kecamatan.toLowerCase().includes(q) ||
          s.npsn.includes(q),
      );
    }
    if (lokasi) {
      list = list
        .map((s) => ({
          ...s,
          jarak_km:
            s.lat !== null && s.lng !== null ? jarakKm(lokasi, { lat: s.lat, lng: s.lng }) : null,
        }))
        .sort((a, b) => (a.jarak_km ?? 9999) - (b.jarak_km ?? 9999));
    }
    return list.slice(0, 8);
  }, [daftarSekolah, query, lokasi]);

  useEffect(() => {
    const q = query.trim();
    setHasilServer(null);
    if (q.length < 3 || hasilLokal.length > 0) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/sekolah?q=${encodeURIComponent(q)}&limit=8`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          data?: Array<{
            id: string;
            npsn: string;
            nama: string;
            jenjang: string;
            kecamatan: string;
            lat: number;
            lng: number;
            sppg_id: string | null;
          }>;
        };
        setHasilServer(
          (json.data ?? []).map((s) => ({
            id: s.id,
            npsn: s.npsn,
            nama: s.nama,
            jenjang: s.jenjang,
            kecamatan: s.kecamatan,
            lat: s.lat,
            lng: s.lng,
            punya_sppg: Boolean(s.sppg_id),
          })),
        );
      } catch {
        // tetap pakai hasil lokal
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, hasilLokal.length]);

  const hasil = hasilServer ?? hasilLokal;

  function gunakanLokasi() {
    if (!("geolocation" in navigator)) {
      setStatusLokasi("tidak_didukung");
      return;
    }
    setStatusLokasi("mencari");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onLokasi({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setStatusLokasi("berhasil");
        setQuery("");
      },
      () => setStatusLokasi("ditolak"),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-h2 font-bold">Di sekolah mana kejadiannya?</h2>
        <p className="text-label text-ink-muted">
          Cari nama sekolah, kecamatan, atau NPSN. Kami akan mencocokkan dapur SPPG yang
          melayaninya.
        </p>
      </div>

      {sekolah ? (
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-primary bg-primary-soft p-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface text-primary">
                <School className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-caption font-medium text-primary">Sekolah terpilih</p>
                <p className="font-heading text-h3 font-semibold text-ink">{sekolah.nama}</p>
                <p className="text-caption text-ink-muted">
                  {sekolah.jenjang} · Kec. {sekolah.kecamatan} · NPSN {sekolah.npsn}
                </p>
              </div>
            </div>
            <Button variant="ghost" onClick={() => onPilih(null)} className="shrink-0">
              Ganti
            </Button>
          </div>

          {/* Nama dapur tetap tersimpan di sistem, tapi disembunyikan di UI (DESIGN.md §4.4) */}
          <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3.5">
            <Building2 className="mt-0.5 size-4 shrink-0 text-ink-muted" aria-hidden="true" />
            {sekolah.punya_sppg ? (
              <p className="text-label text-ink">
                Dilayani oleh: <span className="font-semibold tracking-widest">SPPG •••</span>{" "}
                <span className="text-ink-muted">(nama disembunyikan sampai terverifikasi)</span>
              </p>
            ) : (
              <p className="text-label text-warning">
                Sekolah ini belum terhubung dengan dapur SPPG di sistem, jadi laporan belum bisa
                dikirim. Coba pilih sekolah lain.
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label htmlFor={inputId} className="block text-label font-medium text-ink">
              Nama sekolah <span className="text-danger" aria-hidden="true">*</span>
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id={inputId}
                type="search"
                autoComplete="off"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Contoh: SDN 01 Tembalang"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                className={cn(
                  "h-12 w-full rounded-xl border bg-surface pr-11 pl-10 text-body text-ink placeholder:text-ink-muted/70",
                  "focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30",
                  error ? "border-danger" : "border-line",
                )}
              />
              {query && (
                <button
                  type="button"
                  aria-label="Hapus pencarian"
                  onClick={() => setQuery("")}
                  className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-ink-muted hover:bg-canvas"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
            {error && (
              <p id={errorId} role="alert" className="text-caption font-medium text-danger">
                {error}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              onClick={gunakanLokasi}
              loading={statusLokasi === "mencari"}
            >
              {statusLokasi !== "mencari" && (
                <LocateFixed className="size-4" aria-hidden="true" />
              )}
              Gunakan lokasi saya
            </Button>
            <p className="text-caption text-ink-muted" aria-live="polite">
              {statusLokasi === "berhasil" && "Diurutkan dari sekolah terdekat."}
              {statusLokasi === "ditolak" &&
                "Izin lokasi ditolak. Kamu tetap bisa mencari nama sekolah."}
              {statusLokasi === "tidak_didukung" && "Browser ini tidak mendukung lokasi."}
            </p>
          </div>

          <ul aria-label="Hasil pencarian sekolah" className="space-y-2">
            {hasil.length === 0 ? (
              <li className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-label text-ink-muted">
                {query.trim().length >= 3 ? (
                  <span className="inline-flex items-center gap-2">
                    <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                    Mencari sekolah…
                  </span>
                ) : (
                  "Sekolah tidak ditemukan. Coba kata kunci lain."
                )}
              </li>
            ) : (
              hasil.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => onPilih(s)}
                    className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-primary-soft/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-label font-semibold text-ink">{s.nama}</p>
                      <p className="truncate text-caption text-ink-muted">
                        {s.jenjang} · Kec. {s.kecamatan}
                        {typeof s.jarak_km === "number" && ` · ${s.jarak_km} km`}
                      </p>
                    </div>
                    <Check className="size-4 shrink-0 text-ink-muted/40" aria-hidden="true" />
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}

      <p className="inline-flex items-start gap-2 text-caption text-ink-muted">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        Lokasimu hanya dipakai untuk mengurutkan sekolah terdekat dan tidak ditampilkan ke publik.
      </p>
    </div>
  );
}
