import { useId } from "react";
import { cn } from "@/lib/cn";

const fieldBase =
  "w-full rounded-xl border bg-surface px-3.5 text-body text-ink placeholder:text-ink-muted/70 " +
  "transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary " +
  "disabled:cursor-not-allowed disabled:bg-canvas disabled:opacity-60";

function fieldState(invalid?: boolean) {
  return invalid ? "border-danger focus:border-danger focus:ring-danger/25" : "border-line";
}

type InputProps = React.ComponentProps<"input"> & { invalid?: boolean };

export function Input({ invalid, className, ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn(fieldBase, "h-11", fieldState(invalid), className)}
      {...props}
    />
  );
}

type TextareaProps = React.ComponentProps<"textarea"> & { invalid?: boolean };

export function Textarea({ invalid, className, rows = 4, ...props }: TextareaProps) {
  return (
    <textarea
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cn(fieldBase, "resize-y py-2.5", fieldState(invalid), className)}
      {...props}
    />
  );
}

export function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label className={cn("block text-label font-medium text-ink", className)} {...props} />;
}

type FieldProps = {
  label: string;
  /** Teks bantuan di bawah input. */
  hint?: string;
  /** Pesan error (misal dari react-hook-form). Kalau ada, field jadi invalid. */
  error?: string;
  required?: boolean;
  className?: string;
  /** Render function supaya id & aria otomatis tersambung ke input. */
  children: (props: {
    id: string;
    invalid: boolean;
    "aria-describedby"?: string;
  }) => React.ReactNode;
};

/**
 * Pembungkus label + input + hint/error yang sudah aksesibel.
 *
 * <Field label="Nama sekolah" error={errors.sekolah?.message}>
 *   {(p) => <Input {...p} {...register("sekolah")} />}
 * </Field>
 */
export function Field({ label, hint, error, required, className, children }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>
        {label}
        {required && (
          <span className="ml-0.5 text-danger" aria-hidden="true">
            *
          </span>
        )}
      </Label>
      {children({ id, invalid: Boolean(error), "aria-describedby": describedBy })}
      {error ? (
        <p id={errorId} role="alert" className="text-caption font-medium text-danger">
          {error}
        </p>
      ) : (
        hint && (
          <p id={hintId} className="text-caption text-ink-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
