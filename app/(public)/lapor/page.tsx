import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { ComingSoon } from "@/components/layout";

export const metadata: Metadata = { title: "Lapor" };

export default function LaporPage() {
  return (
    <ComingSoon
      icon={Plus}
      title="Lapor dalam 3 langkah"
      description="Formulir laporan makanan MBG sedang disiapkan. Nanti kamu bisa melapor kurang dari 1 menit."
    />
  );
}
