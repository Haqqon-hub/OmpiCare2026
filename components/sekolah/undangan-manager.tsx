"use client";

import { useId, useState } from "react";
import {
  Ban,
  Check,
  CircleCheck,
  Clock,
  Copy,
  KeyRound,
  Link2,
  Plus,
  Users,
} from "lucide-react";
import type { UndanganItem } from "@/lib/sekolah-types";
import type { Peran } from "@/lib/supabase/types";
import { formatTanggalWaktu } from "@/lib/format";
import { buatUndanganSchema } from "@/lib/validations/undangan";
import {
  Badge,
  Button,
  Card,
  Chip,
  Input,
  NumberStepper,
} from "@/components/ui";

type UndanganManagerProps = {
  items: UndanganItem[];
  peran: Peran;
  sekolahId: string | null;
  modeSimulasiLokal: boolean;
  onCreated: (item: UndanganItem) => void;
  onRevoked: (kode: string) => void;
};

function getUndanganStatus(item: UndanganItem) {
  if (item.dicabut) {
    return { label: "Dicabut", tone: "danger" as const, icon: Ban, active: false };
  }
  if (new Date(item.berlaku_sampai).getTime() <= Date.now()) {
    return {
      label: "Kedaluwarsa",
      tone: "neutral" as const,
      icon: Clock,
      active: false,
    };
  }
  if (item.dipakai >= item.maks_pakai) {
    return {
      label: "Kuota penuh",
      tone: "warning" as const,
      icon: Users,
      active: false,
    };
  }
  return {
    label: "Aktif",
    tone: "primary" as const,
    icon: CircleCheck,
    active: true,
  };
}

function buatKodeSimulasi(peran: "guru" | "siswa"): string {
  const prefix = peran === "guru" ? "GURU" : "SISWA";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let token = "";
  for (let i = 0; i < 6; i++) {
    token += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${token}`;
}

export function UndanganManager({
  items,
  peran,
  sekolahId,
  modeSimulasiLokal,
  onCreated,
  onRevoked,
}: UndanganManagerProps) {
  const kelasId = useId();
  const [roleTarget, setRoleTarget] = useState<"guru" | "siswa">("guru");
  const [kelas, setKelas] = useState("");
  const [maksPakai, setMaksPakai] = useState(1);
  const [hariBerlaku, setHariBerlaku] = useState(7);

  const [creating, setCreating] = useState(false);
  const [revokingKode, setRevokingKode] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [baruDibuat, setBaruDibuat] = useState<UndanganItem | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const canManage = peran === "sekolah" || peran === "admin";

  if (!canManage) {
    return (
      <section aria-labelledby="heading-undangan" className="space-y-3">
        <h2 id="heading-undangan" className="text-h2 font-bold text-ink">
          Kode Undangan Guru &amp; Siswa
        </h2>
        <Card className="flex items-start gap-3">
          <KeyRound className="mt-0.5 size-5 shrink-0 text-ink-muted" aria-hidden="true" />
          <p className="text-label text-ink-muted">
            Pembuatan dan pencabutan kode undangan hanya dapat dilakukan oleh akun
            Operator Sekolah.
          </p>
        </Card>
      </section>
    );
  }

  function handleRoleChange(nextRole: "guru" | "siswa") {
    setRoleTarget(nextRole);
    setMaksPakai(nextRole === "guru" ? 1 : 40);
    setFormError(null);
  }

  async function copyText(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement("textarea");
      el.value = text;
      el.setAttribute("readonly", "");
      el.style.position = "absolute";
      el.style.left = "-9999px";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2500);
  }

  async function handleBuatUndangan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const parsed = buatUndanganSchema.safeParse({
      ...(sekolahId ? { sekolah_id: sekolahId } : {}),
      peran: roleTarget,
      kelas: roleTarget === "siswa" ? kelas.trim() : null,
      maks_pakai: maksPakai,
      hari_berlaku: hariBerlaku,
    });

    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message ?? "Periksa kembali isian kode undangan.",
      );
      return;
    }

    if (modeSimulasiLokal) {
      const created: UndanganItem = {
        kode: buatKodeSimulasi(parsed.data.peran),
        sekolah_id: sekolahId ?? "22222222-2222-4222-8222-222222222201",
        peran: parsed.data.peran,
        kelas: parsed.data.peran === "siswa" ? parsed.data.kelas ?? null : null,
        maks_pakai: parsed.data.maks_pakai ?? (parsed.data.peran === "guru" ? 1 : 40),
        dipakai: 0,
        berlaku_sampai: new Date(
          Date.now() + parsed.data.hari_berlaku * 24 * 3600_000,
        ).toISOString(),
        dicabut: false,
        created_at: new Date().toISOString(),
      };
      onCreated(created);
      setBaruDibuat(created);
      if (parsed.data.peran === "siswa") setKelas("");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/undangan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const json = (await res.json()) as {
        undangan?: UndanganItem;
        error?: { message?: string };
      };

      if (!res.ok || !json.undangan) {
        setFormError(json.error?.message ?? "Gagal membuat kode undangan.");
        return;
      }

      onCreated(json.undangan);
      setBaruDibuat(json.undangan);
      if (parsed.data.peran === "siswa") setKelas("");
    } catch {
      setFormError("Koneksi terputus saat membuat kode undangan. Silakan coba lagi.");
    } finally {
      setCreating(false);
    }
  }

  async function handleCabut(kode: string) {
    setListError(null);

    if (modeSimulasiLokal) {
      onRevoked(kode);
      return;
    }

    setRevokingKode(kode);
    try {
      const res = await fetch(`/api/undangan/${encodeURIComponent(kode)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dicabut: true }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setListError(json.error?.message ?? "Gagal mencabut kode undangan.");
        return;
      }
      onRevoked(kode);
    } catch {
      setListError("Koneksi terputus saat mencabut kode undangan.");
    } finally {
      setRevokingKode(null);
    }
  }

  return (
    <section aria-labelledby="heading-undangan" className="space-y-4">
      <div className="space-y-1">
        <h2 id="heading-undangan" className="text-h2 font-bold text-ink">
          Kode Undangan Guru &amp; Siswa
        </h2>
        <p className="text-label text-ink-muted">
          Buat kode undangan agar guru (bobot 3.0) dan kelas siswa di sekolah
          Bapak/Ibu dapat bergabung tanpa membuka data pribadi.
        </p>
      </div>

      {/* Form Buat Kode Undangan */}
      <Card className="space-y-5">
        <form onSubmit={handleBuatUndangan} noValidate className="space-y-4">
          <div className="space-y-2">
            <span className="block text-label font-medium text-ink">
              Peran penerima undangan
            </span>
            <div className="flex flex-wrap gap-2">
              <Chip
                selected={roleTarget === "guru"}
                onClick={() => handleRoleChange("guru")}
              >
                Guru (1× pakai)
              </Chip>
              <Chip
                selected={roleTarget === "siswa"}
                onClick={() => handleRoleChange("siswa")}
              >
                Siswa per kelas (maks 40×)
              </Chip>
            </div>
          </div>

          {roleTarget === "siswa" && (
            <div className="max-w-xs space-y-1.5">
              <label htmlFor={kelasId} className="block text-label font-medium text-ink">
                Nama kelas <span className="text-danger" aria-hidden="true">*</span>
              </label>
              <Input
                id={kelasId}
                value={kelas}
                invalid={Boolean(formError) && kelas.trim().length === 0}
                onChange={(e) => {
                  setKelas(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Contoh: 5A"
                maxLength={20}
              />
            </div>
          )}

          <div className="flex flex-wrap gap-6">
            <div className="space-y-1.5">
              <span className="block text-label font-medium text-ink">
                Batas pemakaian
              </span>
              <NumberStepper
                label="Batas pemakaian"
                value={maksPakai}
                onChange={setMaksPakai}
                min={1}
                max={40}
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-label font-medium text-ink">
                Masa berlaku (hari)
              </span>
              <NumberStepper
                label="Masa berlaku hari"
                value={hariBerlaku}
                onChange={setHariBerlaku}
                min={1}
                max={14}
              />
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-caption font-medium text-danger">
              {formError}
            </p>
          )}

          <div>
            <Button type="submit" variant="primary" loading={creating}>
              <Plus className="size-4" aria-hidden="true" />
              Buat kode undangan
            </Button>
          </div>
        </form>

        {baruDibuat && (
          <div
            role="status"
            className="space-y-3 rounded-xl border border-primary/30 bg-primary-soft p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-caption font-medium text-primary">
                  Kode undangan baru siap dibagikan
                </p>
                <p className="font-mono text-h3 font-bold tracking-wider text-ink tabular-nums">
                  {baruDibuat.kode}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  onClick={() => copyText(baruDibuat.kode, `new-kode`)}
                >
                  {copiedKey === "new-kode" ? (
                    <Check className="size-4 text-primary" aria-hidden="true" />
                  ) : (
                    <Copy className="size-4" aria-hidden="true" />
                  )}
                  {copiedKey === "new-kode" ? "Tersalin" : "Salin kode"}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    const url =
                      typeof window !== "undefined"
                        ? `${window.location.origin}/undangan/${encodeURIComponent(baruDibuat.kode)}`
                        : `/undangan/${encodeURIComponent(baruDibuat.kode)}`;
                    copyText(url, `new-link`);
                  }}
                >
                  {copiedKey === "new-link" ? (
                    <Check className="size-4 text-primary" aria-hidden="true" />
                  ) : (
                    <Link2 className="size-4" aria-hidden="true" />
                  )}
                  {copiedKey === "new-link" ? "Tautan tersalin" : "Salin tautan"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Daftar Kode Undangan */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-h3 font-semibold text-ink">
            Daftar Kode Undangan
          </h3>
          <span className="rounded-full bg-canvas px-2.5 py-0.5 text-caption font-medium tabular-nums text-ink-muted">
            {items.length} kode
          </span>
        </div>

        {listError && (
          <p role="alert" className="text-caption font-medium text-danger">
            {listError}
          </p>
        )}

        {items.length === 0 ? (
          <p className="text-label text-ink-muted">
            Belum ada kode undangan yang dibuat untuk sekolah ini.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {items.map((item) => {
              const st = getUndanganStatus(item);
              const StatusIcon = st.icon;
              return (
                <li
                  key={item.kode}
                  className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-body font-bold tracking-wider text-ink tabular-nums">
                        {item.kode}
                      </span>
                      <Badge tone="neutral">
                        {item.peran === "guru"
                          ? "Guru"
                          : `Siswa${item.kelas ? ` · Kelas ${item.kelas}` : ""}`}
                      </Badge>
                      <Badge tone={st.tone} icon={StatusIcon}>
                        {st.label}
                      </Badge>
                    </div>
                    <p className="text-caption tabular-nums text-ink-muted">
                      Terpakai {item.dipakai} / {item.maks_pakai} · Berlaku s.d.{" "}
                      {formatTanggalWaktu(item.berlaku_sampai)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => copyText(item.kode, `copy-${item.kode}`)}
                    >
                      {copiedKey === `copy-${item.kode}` ? (
                        <Check className="size-4 text-primary" aria-hidden="true" />
                      ) : (
                        <Copy className="size-4" aria-hidden="true" />
                      )}
                      {copiedKey === `copy-${item.kode}` ? "Tersalin" : "Salin kode"}
                    </Button>

                    {st.active && (
                      <Button
                        variant="ghost"
                        loading={revokingKode === item.kode}
                        onClick={() => handleCabut(item.kode)}
                        className="text-danger hover:bg-danger-soft"
                      >
                        <Ban className="size-4" aria-hidden="true" />
                        Cabut kode
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </section>
  );
}
