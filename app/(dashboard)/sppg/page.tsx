import { requireDashboardPageRoles } from "@/app/(dashboard)/_lib/server-dashboard-guard";
import { UnconfiguredBanner } from "@/app/(dashboard)/_lib/dashboard-ui";
import { SppgDashboardClient } from "./_components/sppg-dashboard-client";

export const dynamic = "force-dynamic";

export default async function SppgDashboardPage() {
  const guard = await requireDashboardPageRoles(["sppg", "admin"], "/sppg");

  if (guard.status === "unconfigured") {
    return <UnconfiguredBanner judul="Dashboard Dapur SPPG" />;
  }

  return <SppgDashboardClient actor={guard.actor} />;
}
