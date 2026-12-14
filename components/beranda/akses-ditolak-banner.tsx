"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ShieldAlert, X } from "lucide-react";
import { buttonVariants } from "@/components/ui";

/**
 * Banner untuk redirect middleware `/?error=akses_ditolak`
 * (akun yang sudah masuk membuka dashboard yang bukan untuk perannya).
 * Dibaca di client agar Beranda tetap bisa memakai ISR (revalidate 60).
 */
export function AksesDitolakBanner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  if (searchParams.get("error") !== "akses_ditolak") return null;

  function tutup() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("error");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border border-warning/30 bg-warning-soft p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="text-label font-semibold text-warning">Akses ditolak</p>
          <p className="text-label text-ink">
            Halaman yang kamu buka hanya tersedia untuk peran tertentu (misalnya
            sekolah, dapur SPPG, atau admin). Silakan masuk dengan akun yang sesuai.
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Link href="/masuk" className={buttonVariants({ variant: "secondary" })}>
          Masuk dengan akun lain
        </Link>
        <button
          type="button"
          onClick={tutup}
          aria-label="Tutup pemberitahuan akses ditolak"
          className="grid size-11 place-items-center rounded-xl text-ink-muted transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
