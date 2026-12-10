"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { NAV_ITEMS, isNavActive, type NavItem } from "./nav-items";

const LEFT: NavItem[] = [NAV_ITEMS.beranda, NAV_ITEMS.peta];
const RIGHT: NavItem[] = [NAV_ITEMS.lacak, NAV_ITEMS.akun];

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-full min-w-11 flex-col items-center justify-center gap-0.5 text-caption font-medium transition-colors",
        active ? "text-primary" : "text-ink-muted hover:text-ink",
      )}
    >
      <Icon className="size-6" strokeWidth={active ? 2.25 : 1.75} aria-hidden="true" />
      {item.label}
    </Link>
  );
}

/**
 * Navigasi bawah khusus mobile (md:hidden).
 * 64px + safe-area, tombol Lapor amber bulat 56px menonjol di tengah.
 */
export function BottomNav() {
  const pathname = usePathname();
  const lapor = NAV_ITEMS.lapor;
  const LaporIcon = lapor.icon;
  const laporActive = isNavActive(pathname, lapor);

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-5">
        {LEFT.map((item) => (
          <li key={item.href}>
            <NavLink item={item} active={isNavActive(pathname, item)} />
          </li>
        ))}

        <li className="flex justify-center">
          <Link
            href={lapor.href}
            aria-current={laporActive ? "page" : undefined}
            className="-mt-5 flex flex-col items-center gap-0.5 text-caption font-semibold text-ink"
          >
            <span className="grid size-14 place-items-center rounded-full bg-cta text-ink shadow-modal ring-4 ring-surface transition-colors hover:bg-cta-hover">
              <LaporIcon className="size-7" strokeWidth={2.5} aria-hidden="true" />
            </span>
            {lapor.label}
          </Link>
        </li>

        {RIGHT.map((item) => (
          <li key={item.href}>
            <NavLink item={item} active={isNavActive(pathname, item)} />
          </li>
        ))}
      </ul>
    </nav>
  );
}
