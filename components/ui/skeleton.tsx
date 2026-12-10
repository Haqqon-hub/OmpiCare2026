import { cn } from "@/lib/cn";

/**
 * Placeholder loading. Bentuknya disesuaikan dengan konten aslinya
 * (DESIGN.md: jangan pakai spinner full-screen).
 */
export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-xl bg-signal-soft", className)}
      {...props}
    />
  );
}
