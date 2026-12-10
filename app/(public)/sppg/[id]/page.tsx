import type { Metadata } from "next";
import { Building2 } from "lucide-react";
import { ComingSoon } from "@/components/layout";

export const metadata: Metadata = { title: "Profil Dapur SPPG" };

export default function ProfilSppgPage() {
  return (
    <ComingSoon
      icon={Building2}
      title="Profil Dapur SPPG"
      description="Halaman profil dapur SPPG, skor kepercayaan, riwayat kasus, dan tren 8 minggu sedang disiapkan."
    />
  );
}
