import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout";

export const metadata: Metadata = { title: "Kebijakan Privasi" };

export default function PrivasiPage() {
  return (
    <ComingSoon
      title="Kebijakan Privasi"
      description="Kebijakan privasi sesuai UU Pelindungan Data Pribadi sedang disiapkan."
    />
  );
}
