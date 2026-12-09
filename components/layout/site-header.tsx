"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonVariants } from "@/components/ui";
import { cn } from "@/lib/cn";
import { Logo } from "./logo";
import { NAV_ITEMS, isNavActive, type NavItem } from "./nav-items";

const DESKTOP_LINKS: Array<Pick<NavItem, "href" | "label" | "match">> = [
  NAV_ITEMS.beranda,
  NAV_ITEMS.peta,
  NAV_ITEMS.lacak,
  { href: "/transparansi", label: "Transparansi" },
];

/**
 * Navbar atas. Desktop: logo + link + CTA "Lapor Sekarang".
 * Mobile: hanya logo (navigasi pindah ke BottomNav).
 */
export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur supports-[backdrop-filter]:bg-surface/75">
      <div className="mx-auto flex h-16 w-full max-w-page items-center justify-between gap-6 px-4 md:px-6">
        <Logo />

        <nav aria-label="Navigasi utama" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {DESKTOP_LINKS.map((item) => {
              const active = isNavActive(pathname, item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex h-11 items-center rounded-xl px-4 text-label font-medium transition-colors",
                      active
                        ? "bg-primary-soft text-primary"
                        : "text-ink-muted hover:bg-canvas hover:text-ink",
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Link
            href={NAV_ITEMS.akun.href}
            aria-current={isNavActive(pathname, NAV_ITEMS.akun) ? "page" : undefined}
            className={buttonVariants({ variant: "ghost" })}
          >
            Masuk
          </Link>
          <Link href={NAV_ITEMS.lapor.href} className={buttonVariants({ variant: "cta" })}>
            Lapor Sekarang
          </Link>
        </div>
      </div>
    </header>
  );
}
