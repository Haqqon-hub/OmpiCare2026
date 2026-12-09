import { BottomNav, SiteFooter, SiteHeader } from "@/components/layout";

/** Layout semua halaman publik: navbar atas, konten, footer, bottom nav (mobile). */
export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <a
        href="#konten"
        className="sr-only z-50 rounded-xl bg-primary px-4 py-3 text-label font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Lewati ke konten utama
      </a>
      <SiteHeader />
      {/* padding bawah di mobile supaya konten tidak ketutup bottom nav (64px + safe-area) */}
      <div
        id="konten"
        className="flex flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0"
      >
        {children}
        <SiteFooter />
      </div>
      <BottomNav />
    </>
  );
}
