"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  FlaskConical,
  Home,
  Inbox,
  LogOut,
  Radar,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { LevelKasus, Peran, SlhsStatus } from "@/lib/supabase/types";

export interface DashboardActorClient {
  userId: string;
  email: string | null;
  peran: Peran;
  nama_tampil: string | null;
  sppg_id: string | null;
  sekolah_id: string | null;
}

const KONFIG_LEVEL: Record<
  LevelKasus | "aman",
  {
    label: string;
    kelas: string;
    ikon: React.ComponentType<{ className?: string }>;
  }
> = {
  aman: {
    label: "Aman",
    kelas: "bg-primary-soft text-primary border-primary/20",
    ikon: ShieldCheck,
  },
  masuk: {
    label: "Masuk",
    kelas: "bg-signal-soft text-signal-text border-signal/20",
    ikon: Inbox,
  },
  sinyal: {
    label: "Sedang dicek (Sinyal)",
    kelas: "bg-signal-soft text-signal-text border-signal/25",
    ikon: Radar,
  },
  waspada: {
    label: "Waspada",
    kelas: "bg-warning-soft text-warning border-warning/25",
    ikon: AlertTriangle,
  },
  terkonfirmasi: {
    label: "Terkonfirmasi lab",
    kelas: "bg-danger-soft text-danger border-danger/25",
    ikon: FlaskConical,
  },
  selesai: {
    label: "Ditindaklanjuti",
    kelas: "bg-primary-soft text-primary border-primary/20",
    ikon: CheckCircle2,
  },
  ditolak: {
    label: "Ditolak",
    kelas: "bg-signal-soft text-signal-text border-signal/20",
    ikon: XCircle,
  },
};

export function LevelBadge({ level }: { level: LevelKasus | "aman" }) {
  const cfg = KONFIG_LEVEL[level] ?? KONFIG_LEVEL.masuk;
  const Ikon = cfg.ikon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${cfg.kelas}`}
    >
      <Ikon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function SlhsBadge({ status }: { status: SlhsStatus }) {
  const map: Record<SlhsStatus, { label: string; kelas: string }> = {
    aktif: {
      label: "SLHS Aktif",
      kelas: "bg-primary-soft text-primary border-primary/20",
    },
    segera_berakhir: {
      label: "SLHS Segera Berakhir",
      kelas: "bg-warning-soft text-warning border-warning/25",
    },
    tidak_ada: {
      label: "Belum Ada SLHS",
      kelas: "bg-danger-soft text-danger border-danger/25",
    },
    kedaluwarsa: {
      label: "SLHS Kedaluwarsa",
      kelas: "bg-danger-soft text-danger border-danger/25",
    },
  };
  const item = map[status] ?? map.tidak_ada;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${item.kelas}`}
    >
      <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{item.label}</span>
    </span>
  );
}

export function formatTanggalWaktu(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatUmurKasus(iso: string | null | undefined): string {
  if (!iso) return "-";
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const jam = Math.floor(diffMs / 3600_000);
  if (jam < 1) {
    const menit = Math.max(1, Math.floor(diffMs / 60_000));
    return `${menit} menit lalu`;
  }
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  return `${hari} hari lalu`;
}

export async function extractApiError(
  res: Response,
  fallback: string
): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { message?: string } };
    return body?.error?.message || fallback;
  } catch {
    return fallback;
  }
}

const LABEL_PERAN: Record<Peran, string> = {
  admin: "Admin Verifikator",
  puskesmas: "Puskesmas / Sanitarian",
  sppg: "Pengelola Dapur SPPG",
  sekolah: "Pihak Sekolah",
  guru: "Guru Terverifikasi",
  siswa: "Siswa",
  publik: "Publik",
};

export function DashboardHeader({
  actor,
  judul,
  subjudul,
}: {
  actor: DashboardActorClient;
  judul: string;
  subjudul: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [keluarLoading, setKeluarLoading] = useState(false);

  const navItems =
    actor.peran === "admin"
      ? [
          { href: "/admin", label: "Antrean Kasus", ikon: ClipboardList },
          { href: "/admin/audit", label: "Audit Log", ikon: ShieldAlert },
          { href: "/sppg", label: "Tinjau SPPG", ikon: ShieldCheck },
          { href: "/", label: "Beranda", ikon: Home },
        ]
      : actor.peran === "puskesmas"
      ? [
          { href: "/admin", label: "Antrean & Lab", ikon: FlaskConical },
          { href: "/", label: "Beranda", ikon: Home },
        ]
      : [
          { href: "/sppg", label: "Dashboard SPPG", ikon: ShieldCheck },
          { href: "/", label: "Beranda", ikon: Home },
        ];

  async function handleLogout() {
    setKeluarLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/masuk");
      router.refresh();
    }
  }

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-md font-display text-lg font-bold tracking-tight text-ink focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <Image
                src="/logo-ompicare.png"
                alt=""
                width={22}
                height={31}
                priority
                className="h-7 w-auto shrink-0"
              />
              <span>
                Ompi<span className="text-primary">Care</span>
              </span>
            </Link>
            <span className="inline-flex items-center rounded-full border border-line bg-canvas px-2.5 py-0.5 text-xs font-medium text-ink-muted">
              {LABEL_PERAN[actor.peran] ?? actor.peran}
            </span>
            <span className="inline-flex items-center rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-medium text-warning">
              Data simulasi OmpiCare
            </span>
          </div>
          <h1 className="mt-1 font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
            {judul}
          </h1>
          <p className="text-sm text-ink-muted">{subjudul}</p>
        </div>

        <nav
          aria-label="Navigasi dashboard"
          className="flex flex-wrap items-center gap-2"
        >
          {navItems.map((item) => {
            const aktif = pathname === item.href;
            const Ikon = item.ikon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-primary ${
                  aktif
                    ? "border-primary bg-primary-soft text-primary"
                    : "border-line bg-surface text-ink hover:bg-canvas"
                }`}
              >
                <Ikon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={handleLogout}
            disabled={keluarLoading}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-medium text-danger transition-colors hover:bg-danger-soft focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{keluarLoading ? "Keluar..." : "Keluar"}</span>
          </button>
        </nav>
      </div>
    </header>
  );
}

export function UnconfiguredBanner({ judul }: { judul: string }) {
  return (
    <main className="mx-auto max-w-[800px] px-4 py-12">
      <div className="rounded-2xl border border-warning/30 bg-warning-soft p-6 shadow-card">
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="mt-0.5 h-6 w-6 shrink-0 text-warning"
            aria-hidden="true"
          />
          <div>
            <h1 className="font-display text-xl font-bold text-ink">{judul}</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Environment Supabase belum dikonfigurasi pada proyek lokal (
              <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, dan{" "}
              <code>SUPABASE_SERVICE_ROLE_KEY</code>). Lengkapi{" "}
              <code>.env.local</code> untuk mengakses data dashboard nyata.
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-cta px-4 py-2 text-sm font-semibold text-ink hover:bg-cta-hover focus:outline-none focus:ring-2 focus:ring-primary"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

export function ErrorBanner({
  pesan,
  onRetry,
}: {
  pesan: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{pesan}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-danger/30 bg-surface px-3.5 py-2 text-xs font-semibold text-danger hover:bg-danger-soft focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Coba lagi</span>
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  judul,
  deskripsi,
}: {
  judul: string;
  deskripsi: string;
}) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-8 text-center shadow-card">
      <ShieldCheck
        className="mx-auto h-10 w-10 text-primary-accent"
        aria-hidden="true"
      />
      <h2 className="mt-3 font-display text-base font-semibold text-ink">
        {judul}
      </h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">{deskripsi}</p>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat data">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-2xl border border-line bg-surface p-5"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-80 animate-pulse rounded-2xl border border-line bg-surface lg:col-span-5" />
        <div className="h-80 animate-pulse rounded-2xl border border-line bg-surface lg:col-span-7" />
      </div>
    </div>
  );
}
