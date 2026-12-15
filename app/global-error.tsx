"use client";

import { useEffect } from "react";
import "./globals.css";

/**
 * Cadangan terakhir jika root layout gagal dirender.
 * Wajib merender <html> & <body> sendiri (menggantikan root layout).
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="id">
      <body className="flex min-h-screen items-center justify-center bg-canvas px-4 font-sans text-ink antialiased">
        <main
          role="alert"
          className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-surface p-6 text-center shadow-card"
        >
          <h1 className="text-h2 font-bold">OmpiCare belum bisa dimuat</h1>
          <p className="text-body text-ink-muted">
            Terjadi gangguan pada aplikasi. Silakan coba lagi beberapa saat lagi.
          </p>
          {error.digest && (
            <p className="text-caption text-ink-muted">
              Kode referensi: <span className="font-mono font-semibold text-ink">{error.digest}</span>
            </p>
          )}
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-4 text-label font-semibold text-white hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Coba lagi
          </button>
        </main>
      </body>
    </html>
  );
}
