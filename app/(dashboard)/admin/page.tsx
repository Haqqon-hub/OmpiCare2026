import { requireDashboardPageRoles } from "@/app/(dashboard)/_lib/server-dashboard-guard";
import { UnconfiguredBanner } from "@/app/(dashboard)/_lib/dashboard-ui";
import { AdminDashboardClient } from "./_components/admin-dashboard-client";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const guard = await requireDashboardPageRoles(["admin", "puskesmas"], "/admin");

  if (guard.status === "unconfigured") {
    return <UnconfiguredBanner judul="Dashboard Admin & Verifikasi" />;
  }

  return <AdminDashboardClient actor={guard.actor} />;
}
