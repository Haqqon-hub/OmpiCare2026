import { cn } from "@/lib/cn";

type CardProps = React.ComponentProps<"div"> & {
  /** Hilangkan padding bawaan, misal untuk kartu berisi gambar/peta penuh. */
  flush?: boolean;
};

/** Kartu bento: rounded 16px, border line, shadow halus. */
export function Card({ flush = false, className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-line bg-surface shadow-card",
        !flush && "p-5 md:p-6",
        className,
      )}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 className={cn("font-heading text-h3 font-semibold", className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p className={cn("text-label text-ink-muted", className)} {...props} />;
}
