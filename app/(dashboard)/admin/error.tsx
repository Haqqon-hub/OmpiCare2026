"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ErrorBanner } from "@/app/(dashboard)/_lib/dashboard-ui";

export default function AdminError({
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
    <div className="min-h-screen bg-canvas">
      <main className="mx-auto max-w-[800px] space-y-4 px-4 py-12">
        <ErrorBanner
          pesan="Dashboard Admin mengalami kendala saat dimuat. Silakan coba lagi."
          onRetry={reset}
        />
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center rounded-xl border border-line bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-canvas"
        >
          Kembali ke Beranda
        </Link>
      </main>
    </div>
  );
}
