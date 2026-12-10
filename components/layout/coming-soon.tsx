import type { LucideIcon } from "lucide-react";
import { Construction } from "lucide-react";

/** Placeholder sementara untuk halaman yang belum dibangun. */
export function ComingSoon({
  title,
  description,
  icon: Icon = Construction,
}: {
  title: string;
  description: string;
  icon?: LucideIcon;
}) {
  return (
    <main className="mx-auto flex w-full max-w-page flex-1 flex-col items-center justify-center gap-4 px-4 py-20 text-center md:px-6">
      <span className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">
        <Icon className="size-7" aria-hidden="true" />
      </span>
      <h1 className="text-h2 font-bold">{title}</h1>
      <p className="max-w-md text-ink-muted">{description}</p>
    </main>
  );
}
