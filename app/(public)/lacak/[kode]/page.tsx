import type { Metadata } from "next";
import { Search } from "lucide-react";
import { ComingSoon } from "@/components/layout";

export const metadata: Metadata = { title: "Detail Lacak Laporan" };

export default async function LacakDetailPage({
  params,
}: {
  params: Promise<{ kode: string }>;
}) {
  const { kode } = await params;
  const decoded = decodeURIComponent(kode);

  return (
    <ComingSoon
      icon={Search}
      title={`Lacak Laporan (${decoded})`}
      description="Halaman timeline status laporan berdasarkan kode lacak sedang disiapkan."
    />
  );
}
