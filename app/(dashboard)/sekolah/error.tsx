"use client";

import { useEffect } from "react";
import { BottomNav, ErrorState, SiteHeader } from "@/components/layout";

export default function SekolahError({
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
    <>
      <SiteHeader />
      <div className="flex flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        <ErrorState
          title="Dashboard sekolah belum bisa dimuat"
          description="Terjadi gangguan saat memuat data sekolah. Mohon Bapak/Ibu coba lagi beberapa saat lagi."
          digest={error.digest}
          onRetry={reset}
        />
      </div>
      <BottomNav />
    </>
  );
}
