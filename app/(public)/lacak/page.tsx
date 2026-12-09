import type { Metadata } from "next";
import { Search } from "lucide-react";
import { ComingSoon } from "@/components/layout";

export const metadata: Metadata = { title: "Lacak Laporan" };

export default function LacakPage() {
  return (
    <ComingSoon
      icon={Search}
      title="Lacak Laporan"
      description="Halaman cek status laporan dengan kode lacak sedang disiapkan."
    />
  );
}
