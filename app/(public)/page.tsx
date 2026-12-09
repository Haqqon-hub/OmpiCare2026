import Link from "next/link";
import { buttonVariants } from "@/components/ui";

// Placeholder sementara — nanti diganti halaman Beranda sesuai DESIGN.md.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-page flex-1 flex-col items-start justify-center gap-6 px-4 py-16 md:px-6">
      <h1 className="text-h1 font-bold tracking-tight md:text-h1-lg">
        Pastikan makanan anak kita aman.
      </h1>
      <p className="max-w-xl text-ink-muted">
        OmpiCare sedang dibangun. Buka halaman design system untuk melihat komponen dasar.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/design-system" className={buttonVariants({ variant: "cta", size: "lg" })}>
          Lihat Design System
        </Link>
      </div>
    </main>
  );
}
