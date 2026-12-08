"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Lock, RefreshCw, ShieldAlert } from "lucide-react";
import type { StatusLogRow } from "@/lib/supabase/types";
import {
  type DashboardActorClient,
  DashboardHeader,
  DashboardSkeleton,
  EmptyState,
  ErrorBanner,
  extractApiError,
  formatTanggalWaktu,
} from "@/app/(dashboard)/_lib/dashboard-ui";

const PILIHAN_AKSI = [
  { value: "", label: "Semua Aksi" },
  { value: "laporan_diterima", label: "Laporan diterima" },
  { value: "naik_level", label: "Naik level" },
  { value: "konfirmasi", label: "Konfirmasi terverifikasi" },
  { value: "hak_jawab", label: "Hak jawab SPPG" },
  { value: "moderasi_bukti_disetujui", label: "Moderasi bukti disetujui" },
  { value: "moderasi_bukti_ditolak", label: "Moderasi bukti ditolak" },
  { value: "hasil_lab", label: "Hasil lab simulasi" },
  { value: "pengajuan_persetujuan_ganda", label: "Pengajuan persetujuan 1/2" },
  { value: "persetujuan_ganda_selesai", label: "Persetujuan ganda 2/2" },
  { value: "tolak", label: "Penolakan kasus" },
  { value: "tolak_palsu", label: "Penolakan terindikasi palsu" },
  { value: "buka_identitas", label: "Pembukaan identitas darurat" },
  { value: "sembunyikan_tanggapan", label: "Sembunyikan tanggapan" },
];

export function AuditLogClient({ actor }: { actor: DashboardActorClient }) {
  const [logs, setLogs] = useState<StatusLogRow[]>([]);
  const [aksiFilter, setAksiFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const muatAudit = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ limit: "100" });
      if (aksiFilter) qs.set("aksi", aksiFilter);
      const res = await fetch(`/api/audit?${qs.toString()}`, { cache: "no-store" });
      if (!res.ok) {
        throw new Error(await extractApiError(res, "Gagal memuat audit log."));
      }
      const json = (await res.json()) as { data?: StatusLogRow[] };
      setLogs(json.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat audit log.");
    } finally {
      setLoading(false);
    }
  }, [aksiFilter]);

  useEffect(() => {
    void muatAudit();
  }, [muatAudit]);

  return (
    <div className="min-h-screen bg-canvas">
      <DashboardHeader
        actor={actor}
        judul="Audit Log Permanen"
        subjudul="Jejak akuntabilitas append-only seluruh perubahan status, moderasi bukti, dan pembukaan identitas."
      />

      <main className="mx-auto max-w-[1200px] space-y-5 px-4 py-6">
        <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary-soft p-4 text-sm text-primary">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Tabel <code>status_log</code> bersifat <strong>append-only</strong> dan dilindungi
            trigger database. Tidak ada pihak (termasuk admin) yang dapat mengubah atau menghapus
            catatan log yang sudah tersimpan.
          </p>
        </div>

        {error && <ErrorBanner pesan={error} onRetry={muatAudit} />}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="filter-aksi" className="text-xs font-semibold text-ink">
              Filter jenis aksi:
            </label>
            <select
              id="filter-aksi"
              value={aksiFilter}
              onChange={(e) => setAksiFilter(e.target.value)}
              className="min-h-[44px] rounded-xl border border-line bg-canvas px-3 text-xs font-medium text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {PILIHAN_AKSI.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => void muatAudit()}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-xs font-semibold text-ink hover:bg-canvas disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Muat ulang ({logs.length})</span>
          </button>
        </div>

        {loading ? (
          <DashboardSkeleton />
        ) : logs.length === 0 ? (
          <EmptyState
            judul="Belum ada catatan audit"
            deskripsi="Belum ada aktivitas yang cocok dengan filter jenis aksi yang dipilih."
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-canvas text-[11px] uppercase tracking-wide text-ink-muted">
                    <th className="px-4 py-3 font-semibold">Waktu</th>
                    <th className="px-4 py-3 font-semibold">Aktor</th>
                    <th className="px-4 py-3 font-semibold">Aksi</th>
                    <th className="px-4 py-3 font-semibold">Perubahan</th>
                    <th className="px-4 py-3 font-semibold">Alasan / Keterangan</th>
                    <th className="px-4 py-3 font-semibold">Referensi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {logs.map((row) => {
                    const sensitif =
                      row.aksi === "buka_identitas" ||
                      row.aksi === "tolak_palsu" ||
                      row.aksi === "pengajuan_persetujuan_ganda";
                    return (
                      <tr key={row.id} className="align-top hover:bg-canvas/60">
                        <td className="whitespace-nowrap px-4 py-3 text-ink-muted">
                          {formatTanggalWaktu(row.created_at)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium capitalize text-ink">
                          {row.aktor_peran ?? "sistem"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              sensitif
                                ? "bg-warning-soft text-warning"
                                : "bg-signal-soft text-signal-text"
                            }`}
                          >
                            {sensitif && (
                              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>{row.aksi.replace(/_/g, " ")}</span>
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-ink">
                          {row.dari || row.ke
                            ? `${row.dari ?? "-"} → ${row.ke ?? "-"}`
                            : "-"}
                        </td>
                        <td className="min-w-[240px] px-4 py-3 text-ink">
                          {row.alasan ?? "-"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-ink-muted">
                          {row.kasus_id ? `Kasus: ${row.kasus_id.slice(0, 8)}` : ""}
                          {row.kasus_id && row.laporan_id ? " · " : ""}
                          {row.laporan_id ? `Lap: ${row.laporan_id.slice(0, 8)}` : ""}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
