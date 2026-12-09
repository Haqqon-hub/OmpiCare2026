import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout";

export const metadata: Metadata = { title: "Metodologi" };

export default function MetodologiPage() {
  return (
    <ComingSoon
      title="Metodologi"
      description="Penjelasan cara OmpiCare menghitung skor laporan dan level kasus sedang disiapkan."
    />
  );
}
