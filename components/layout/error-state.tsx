"use client";

import Link from "next/link";
import { CloudOff, Home, RefreshCw } from "lucide-react";
import { Button, Card, buttonVariants } from "@/components/ui";

/**
 * State error yang tenang (DESIGN.md §4.12): ikon + teks, tombol coba lagi,
 * dan jalan keluar ke Beranda. Tidak menampilkan detail teknis ke pengguna.
 */
export function ErrorState({
  title = "Halaman belum bisa dimuat",
  description = "Terjadi gangguan saat memuat data. Periksa koneksi internetmu, lalu coba lagi beberapa saat lagi.",
  digest,
  onRetry,
}: {
  title?: string;
  description?: string;
  digest?: string;
  onRetry?: () => void;
}) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-12 md:px-6">
      <Card className="space-y-5 text-center" role="alert">
        <div className="flex flex-col items-center gap-3">
          <span className="grid size-14 place-items-center rounded-2xl bg-signal-soft text-signal-text">
            <CloudOff className="size-7" aria-hidden="true" />
          </span>
          <h1 className="text-h2 font-bold text-ink">{title}</h1>
          <p className="max-w-md text-body text-ink-muted">{description}</p>
          {digest && (
            <p className="text-caption text-ink-muted">
              Kode referensi:{" "}
              <span className="font-mono font-semibold text-ink">{digest}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap justify-center gap-3 border-t border-line pt-4">
          {onRetry && (
            <Button variant="primary" onClick={onRetry}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Coba lagi
            </Button>
          )}
          <Link href="/" className={buttonVariants({ variant: "secondary" })}>
            <Home className="size-4" aria-hidden="true" />
            Kembali ke Beranda
          </Link>
        </div>
      </Card>
    </main>
  );
}
