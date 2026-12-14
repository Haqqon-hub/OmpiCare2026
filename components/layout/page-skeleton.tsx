import { Skeleton } from "@/components/ui";

/**
 * Skeleton halaman generik (DESIGN.md §4.12): bentuknya meniru header + kartu,
 * tanpa spinner penuh layar.
 */
export function PageSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <main
      className="mx-auto w-full max-w-page flex-1 space-y-8 px-4 py-8 md:px-6 md:py-12"
      aria-busy="true"
    >
      <p role="status" className="sr-only">
        Memuat halaman…
      </p>

      <div className="space-y-3">
        <Skeleton className="h-6 w-40 rounded-full" />
        <Skeleton className="h-10 w-full max-w-lg" />
        <Skeleton className="h-5 w-full max-w-2xl" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-4">
        {Array.from({ length: cards }).map((_, i) => (
          <div
            key={i}
            className="space-y-3 rounded-2xl border border-line bg-surface p-5 shadow-card"
          >
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3 w-full" />
          </div>
        ))}
      </div>

      <div className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-card md:p-6">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-48 w-full md:h-64" />
      </div>
    </main>
  );
}
