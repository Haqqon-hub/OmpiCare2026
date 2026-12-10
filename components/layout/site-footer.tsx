import Link from "next/link";
import { SimulationLabel } from "@/components/ui";
import { Logo } from "./logo";

const LINKS = [
  { href: "/transparansi", label: "Transparansi" },
  { href: "/metodologi", label: "Metodologi" },
  { href: "/privasi", label: "Kebijakan Privasi" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex w-full max-w-page flex-col gap-6 px-4 py-8 md:flex-row md:items-start md:justify-between md:px-6">
        <div className="max-w-sm space-y-3">
          <Logo />
          <p className="text-label text-ink-muted">
            Bersama memastikan makanan bergizi gratis aman untuk anak sekolah.
          </p>
          <SimulationLabel>
            Prototipe lomba — semua data adalah data simulasi OmpiCare
          </SimulationLabel>
        </div>

        <nav aria-label="Tautan informasi">
          <ul className="flex flex-col gap-1 md:items-end">
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex min-h-11 items-center text-label text-ink-muted hover:text-primary"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
