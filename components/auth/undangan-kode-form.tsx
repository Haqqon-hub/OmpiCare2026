"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button, Field, Input } from "@/components/ui";

export function UndanganKodeForm({
  initialKode = "",
}: {
  initialKode?: string;
}) {
  const router = useRouter();
  const [kode, setKode] = useState(initialKode);
  const [error, setError] = useState<string | undefined>();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleaned = kode.trim().toUpperCase();
    if (cleaned.length < 4) {
      setError("Masukkan kode undangan minimal 4 karakter.");
      return;
    }
    setError(undefined);
    router.push(`/undangan/${encodeURIComponent(cleaned)}`);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      <Field label="Coba kode undangan lain" error={error}>
        {(p) => (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              {...p}
              type="text"
              placeholder="Contoh: GURU-SIM001"
              className="font-mono uppercase tracking-wider"
              value={kode}
              onChange={(e) => {
                setKode(e.target.value.toUpperCase());
                if (error) setError(undefined);
              }}
            />
            <Button type="submit" variant="primary" className="shrink-0">
              Periksa Kode
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        )}
      </Field>
    </form>
  );
}
