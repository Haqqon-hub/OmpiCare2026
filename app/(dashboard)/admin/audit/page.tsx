import { requireDashboardPageRoles } from "@/app/(dashboard)/_lib/server-dashboard-guard";
import { UnconfiguredBanner } from "@/app/(dashboard)/_lib/dashboard-ui";
import { AuditLogClient } from "./_components/audit-log-client";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  const guard = await requireDashboardPageRoles(["admin"], "/admin/audit");

  if (guard.status === "unconfigured") {
    return <UnconfiguredBanner judul="Audit Log Permanen" />;
  }

  return <AuditLogClient actor={guard.actor} />;
}
