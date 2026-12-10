import type { Metadata } from "next";
import { UserRound } from "lucide-react";
import { ComingSoon } from "@/components/layout";

export const metadata: Metadata = { title: "Masuk" };

export default function MasukPage() {
  return (
    <ComingSoon
      icon={UserRound}
      title="Masuk ke OmpiCare"
      description="Halaman masuk untuk sekolah, SPPG, dan admin sedang disiapkan."
    />
  );
}
