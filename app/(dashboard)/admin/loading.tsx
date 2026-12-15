import { DashboardSkeleton } from "@/app/(dashboard)/_lib/dashboard-ui";

export default function AdminLoading() {
  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-[1200px] px-4 py-8">
        <DashboardSkeleton />
      </div>
    </div>
  );
}
