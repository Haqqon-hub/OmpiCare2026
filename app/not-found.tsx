import type { Metadata } from "next";
import Link from "next/link";
import { Home, Search, SearchX } from "lucide-react";
import { BottomNav, SiteFooter, SiteHeader } from "@/components/layout";
import { Card, buttonVariants } from "@/components/ui";

export const metadata: Metadata = {
  title: "Halaman tidak ditemukan",
  robots: { index: false },
};

/** Halaman 404 global, dibungkus header/footer agar pengguna tetap bisa bernavigasi. */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <div className="flex flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-12 md:px-6">
          <Card className="space-y-5 text-center">
            <div className="flex flex-col items-center gap-3">
              <span className="grid size-14 place-items-center rounded-2xl bg-signal-soft text-signal-text">
                <SearchX className="size-7" aria-hidden="true" />
              </span>
              <p className="font-mono text-caption font-semibold text-ink-muted">404</p>
              <h1 className="text-h2 font-bold text-ink">Halaman tidak ditemukan</h1>
              <p className="max-w-md text-body text-ink-muted">
                Alamat yang kamu buka tidak tersedia atau sudah dipindahkan. Kamu
                bisa kembali ke Beranda atau melacak laporan dengan kode lacak.
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-3 border-t border-line pt-4">
              <Link href="/" className={buttonVariants({ variant: "primary" })}>
                <Home className="size-4" aria-hidden="true" />
                Kembali ke Beranda
              </Link>
              <Link href="/lacak" className={buttonVariants({ variant: "secondary" })}>
                <Search className="size-4" aria-hidden="true" />
                Lacak laporan
              </Link>
            </div>
          </Card>
        </main>
        <SiteFooter />
      </div>
      <BottomNav />
    </>
  );
}
