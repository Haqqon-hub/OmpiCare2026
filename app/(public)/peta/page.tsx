import type { Metadata } from "next";
import { MapIcon } from "lucide-react";
import { ComingSoon } from "@/components/layout";

export const metadata: Metadata = { title: "Peta Pemantauan" };

export default function PetaPage() {
  return (
    <ComingSoon
      icon={MapIcon}
      title="Peta Pemantauan"
      description="Peta status dapur SPPG di sekitarmu sedang disiapkan."
    />
  );
}
