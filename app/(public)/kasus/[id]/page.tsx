import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { ComingSoon } from "@/components/layout";

export const metadata: Metadata = { title: "Detail Kasus" };

export default function DetailKasusPage() {
  return (
    <ComingSoon
      icon={FileText}
      title="Detail Kasus"
      description="Halaman detail kasus, foto termoderasi, timeline status, dan kartu Hak Jawab SPPG sedang disiapkan."
    />
  );
}
