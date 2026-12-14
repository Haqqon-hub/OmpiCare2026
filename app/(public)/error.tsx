"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/layout";

export default function PublicError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Detail teknis hanya dicatat di console, tidak ditampilkan ke pengguna.
    console.error(error);
  }, [error]);

  return <ErrorState digest={error.digest} onRetry={reset} />;
}
