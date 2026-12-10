import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout";

export const metadata: Metadata = { title: "Transparansi" };

export default function TransparansiPage() {
  return (
    <ComingSoon
      title="Transparansi"
      description="Statistik moderasi dan tindak lanjut laporan sedang disiapkan."
    />
  );
}
