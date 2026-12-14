import { BottomNav, PageSkeleton, SiteHeader } from "@/components/layout";

/** Loading Dashboard Sekolah (route ini merender header sendiri, tanpa layout grup). */
export default function SekolahLoading() {
  return (
    <>
      <SiteHeader />
      <div className="flex flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        <PageSkeleton cards={3} />
      </div>
      <BottomNav />
    </>
  );
}
