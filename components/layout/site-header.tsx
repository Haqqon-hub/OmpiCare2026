"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, UserCheck } from "lucide-react";
import { buttonVariants } from "@/components/ui";
import { AUTH_CHANGED_EVENT, getDefaultRedirectByPeran } from "@/lib/auth-types";
import { cn } from "@/lib/cn";
import { PERAN_LABEL } from "@/lib/format";
import type { Peran } from "@/lib/supabase/types";
import { Logo } from "./logo";
import { NAV_ITEMS, isNavActive, type NavItem } from "./nav-items";

const DESKTOP_LINKS: Array<Pick<NavItem, "href" | "label" | "match">> = [
  NAV_ITEMS.beranda,
  NAV_ITEMS.peta,
  NAV_ITEMS.lacak,
  { href: "/transparansi", label: "Transparansi" },
];

const DASHBOARD_ROLES: Peran[] = ["admin", "puskesmas", "sppg", "sekolah", "guru"];

/**
 * Navbar atas. Desktop: logo + link + status akun/dashboard + CTA "Lapor Sekarang".
 * Mobile: hanya logo (navigasi pindah ke BottomNav).
 */
export function SiteHeader() {
  const pathname = usePathname();
  const [activePeran, setActivePeran] = useState<Peran | null>(null);

  useEffect(() => {
    let active = true;

    async function loadSession() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json().catch(() => null)) as {
          authenticated?: boolean;
          user?: { peran?: Peran } | null;
        } | null;

        if (!active) return;
        if (json?.authenticated && json.user?.peran) {
          setActivePeran(json.user.peran);
        } else {
          setActivePeran(null);
        }
      } catch {
        // Biarkan tampil sebagai "Masuk" jika jaringan gagal.
      }
    }

    void loadSession();
    const handleAuthChange = () => {
      void loadSession();
    };
    window.addEventListener(AUTH_CHANGED_EVENT, handleAuthChange);

    return () => {
      active = false;
      window.removeEventListener(AUTH_CHANGED_EVENT, handleAuthChange);
    };
  }, [pathname]);

  const hasDashboard = activePeran !== null && DASHBOARD_ROLES.includes(activePeran);
  const dashboardHref = activePeran ? getDefaultRedirectByPeran(activePeran) : "/masuk";
  const peranLabel = activePeran ? (PERAN_LABEL[activePeran] ?? activePeran) : null;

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
          {hasDashboard ? (
            <>
              <Link
                href={dashboardHref}
                aria-current={pathname.startsWith(dashboardHref) ? "page" : undefined}
                className={buttonVariants({ variant: "secondary" })}
              >
                <LayoutDashboard className="size-4 text-primary" aria-hidden="true" />
                Dashboard {peranLabel}
              </Link>
              <Link
                href={NAV_ITEMS.akun.href}
                aria-current={pathname === "/masuk" ? "page" : undefined}
                className={buttonVariants({ variant: "ghost" })}
              >
                Akun
              </Link>
            </>
          ) : activePeran ? (
            <Link
              href={NAV_ITEMS.akun.href}
              aria-current={isNavActive(pathname, NAV_ITEMS.akun) ? "page" : undefined}
              className={buttonVariants({ variant: "secondary" })}
            >
              <UserCheck className="size-4 text-primary" aria-hidden="true" />
              {peranLabel}
            </Link>
          ) : (
            <Link
              href={NAV_ITEMS.akun.href}
              aria-current={isNavActive(pathname, NAV_ITEMS.akun) ? "page" : undefined}
              className={buttonVariants({ variant: "ghost" })}
            >
              Masuk
            </Link>
          )}
          <Link href={NAV_ITEMS.lapor.href} className={buttonVariants({ variant: "cta" })}>
            Lapor Sekarang
          </Link>
        </div>
      </div>
    </header>
  );
}
