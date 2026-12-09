import { House, MapIcon, Plus, Search, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Path lain yang dianggap "aktif" untuk menu ini. */
  match?: string[];
};

/** Urutan sesuai DESIGN.md: Beranda · Peta · [Lapor] · Lacak · Akun */
export const NAV_ITEMS = {
  beranda: { href: "/", label: "Beranda", icon: House },
  peta: { href: "/peta", label: "Peta", icon: MapIcon },
  lapor: { href: "/lapor", label: "Lapor", icon: Plus },
  lacak: { href: "/lacak", label: "Lacak", icon: Search },
  akun: {
    href: "/masuk",
    label: "Akun",
    icon: UserRound,
    match: ["/masuk", "/undangan", "/sekolah"],
  },
} satisfies Record<string, NavItem>;

export function isNavActive(pathname: string, item: Pick<NavItem, "href" | "match">): boolean {
  if (item.href === "/") return pathname === "/";
  const paths = [item.href, ...(item.match ?? [])];
  return paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
