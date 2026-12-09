import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/cn";

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="OmpiCare — kembali ke beranda"
      className={cn("inline-flex items-center gap-2 rounded-xl", className)}
    >
      <span className="grid size-9 place-items-center rounded-xl bg-primary text-white">
        <ShieldCheck className="size-5" aria-hidden="true" />
      </span>
      <span className="font-heading text-h3 font-bold tracking-tight text-ink">
        Ompi<span className="text-primary">Care</span>
      </span>
    </Link>
  );
}
