import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/cn";

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="OmpiCare — kembali ke beranda"
      className={cn("inline-flex items-center gap-2.5 rounded-xl", className)}
    >
      <Image
        src="/logo-ompicare.png"
        alt=""
        width={28}
        height={40}
        priority
        className="h-9 w-auto shrink-0"
      />
      <span className="font-heading text-h3 font-bold tracking-tight text-ink">
        Ompi<span className="text-primary">Care</span>
      </span>
    </Link>
  );
}
