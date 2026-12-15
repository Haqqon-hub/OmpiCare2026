"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Database,
  Download,
  EyeOff,
  FileSpreadsheet,
  Filter,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardTitle,
  LevelBadge,
  SimulationLabel,
  type Level,
} from "@/components/ui";
import { formatTanggalWaktu } from "@/lib/format";
import type { ExportKasusRow } from "@/lib/transparansi-types";

type ExportCsvCardProps = {
  modeSimulasiLokal: boolean;
  kecamatanOptions: string[];
  sampelPublik: ExportKasusRow[];
};

const LEVEL_FILTER_OPTIONS = [
  { value: "", label: "Semua level publik" },
  { value: "sinyal", label: "Sinyal (Sedang dicek)" },
  { value: "waspada", label: "Waspada" },
  { value: "terkonfirmasi", label: "Terkonfirmasi lab" },
  { value: "selesai", label: "Selesai" },
] as const;

function toBadgeLevel(raw: string): Level {
  if (
    raw === "sinyal" ||
    raw === "waspada" ||
    raw === "terkonfirmasi" ||
    raw === "selesai" ||
    raw === "aman"
  ) {
    return raw;
  }
  return "sinyal";
}

function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return "";
  let str = String(val).replace(/\r?\n/g, " ").trim();
  // Cegah CSV Formula Injection (=, +, -, @) — selaras dengan app/api/export/route.ts
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(",") || str.includes('"')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvContent(rows: ExportKasusRow[]): string {
  const headers = [
    "id_kasus",
    "level",
    "kecamatan",
    "kode_sppg",
    "nama_sppg",
    "jumlah_laporan",
    "jumlah_sekolah_terdampak",
    "jumlah_tanggapan_sppg",
    "dibuka_pada",
    "ditutup_pada",
    "hasil_akhir",
    "keterangan_data",
  ];

  const lines = [headers.join(",")];
  for (const row of rows) {
    const isSinyal = row.level === "sinyal";
    const cells = [
      row.id,
      row.level,
      row.kecamatan,
      isSinyal || !row.sppg_kode
        ? "TERSEMBUNYI_BELUM_TERVERIFIKASI"
        : row.sppg_kode,
      isSinyal || !row.sppg_nama
        ? "Disembunyikan hingga terverifikasi"
        : row.sppg_nama,
      row.jumlah_laporan,
      row.jumlah_sekolah_terdampak,
      row.jumlah_tanggapan,
      row.dibuka_at,
      row.ditutup_at ?? "",
      row.hasil_akhir ?? "",
      row.is_simulasi ? "DATA_SIMULASI_OMPICARE" : "DATA_TERVERIFIKASI",
    ].map(escapeCsvCell);
    lines.push(cells.join(","));
  }

  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function ExportCsvCard({
  modeSimulasiLokal,
  kecamatanOptions,
  sampelPublik,
}: ExportCsvCardProps) {
  const [selectedLevel, setSelectedLevel] = useState("");
  const [selectedKecamatan, setSelectedKecamatan] = useState("");
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);

  const filteredRows = useMemo(() => {
    return sampelPublik.filter((row) => {
      if (selectedLevel && row.level !== selectedLevel) return false;
      if (selectedKecamatan && row.kecamatan !== selectedKecamatan) {
        return false;
      }
      return true;
    });
  }, [sampelPublik, selectedLevel, selectedKecamatan]);

  function handleDownloadCsv() {
    const tanggal = new Date().toISOString().slice(0, 10);
    const filename = `ompicare-data-terbuka-simulasi-${tanggal}.csv`;

    if (!modeSimulasiLokal) {
      const params = new URLSearchParams();
      if (selectedLevel) params.set("level", selectedLevel);
      if (selectedKecamatan) params.set("kecamatan", selectedKecamatan);
      const query = params.toString();
      const url = query ? `/api/export?${query}` : "/api/export";

      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);

      setDownloadStatus(
        `Mengunduh data terbuka CSV (${filteredRows.length} baris pratinjau cocok dengan filter).`,
      );
      return;
    }

    const csv = buildCsvContent(filteredRows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(objectUrl);

    setDownloadStatus(
      `Berhasil mengunduh ${filename} (${filteredRows.length} baris data simulasi tanpa PII).`,
    );
  }

  return (
    <Card className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="primary" icon={FileSpreadsheet}>
              Data Terbuka CSV
            </Badge>
            <SimulationLabel>Tanpa PII &amp; hash</SimulationLabel>
          </div>
          <CardTitle className="text-h2">
            Unduh Data Terbuka Kasus Publik
          </CardTitle>
          <CardDescription>
            Berisi agregat kasus publik (`v_kasus_publik`) untuk keperluan riset
            dan pengawasan masyarakat. Tidak pernah menyertakan{" "}
            <code className="font-mono text-caption text-ink">pelapor_id</code>,
            nomor HP, sekolah spesifik pelapor, maupun nama dapur pada level
            Sinyal.
          </CardDescription>
        </div>

        <Button
          type="button"
          variant="primary"
          onClick={handleDownloadCsv}
          className="shrink-0"
        >
          <Download className="size-4" aria-hidden="true" />
          Unduh Data Terbuka (.csv)
        </Button>
      </div>

      {/* Filter level & kecamatan */}
      <div className="grid gap-3 rounded-xl border border-line bg-canvas p-3.5 sm:grid-cols-2 lg:grid-cols-3 lg:items-end">
        <div className="space-y-1.5">
          <label
            htmlFor="filter-csv-level"
            className="flex items-center gap-1.5 text-label font-medium text-ink"
          >
            <Filter className="size-3.5 text-ink-muted" aria-hidden="true" />
            Filter level kasus
          </label>
          <select
            id="filter-csv-level"
            value={selectedLevel}
            onChange={(e) => {
              setSelectedLevel(e.target.value);
              setDownloadStatus(null);
            }}
            className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-label text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            {LEVEL_FILTER_OPTIONS.map((opt) => (
              <option key={opt.value || "all"} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="filter-csv-kecamatan"
            className="flex items-center gap-1.5 text-label font-medium text-ink"
          >
            <Database className="size-3.5 text-ink-muted" aria-hidden="true" />
            Filter kecamatan
          </label>
          <select
            id="filter-csv-kecamatan"
            value={selectedKecamatan}
            onChange={(e) => {
              setSelectedKecamatan(e.target.value);
              setDownloadStatus(null);
            }}
            className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-label text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="">Semua kecamatan</option>
            {kecamatanOptions.map((kec) => (
              <option key={kec} value={kec}>
                {kec}
              </option>
            ))}
          </select>
        </div>

        <div className="flex min-h-[44px] items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2 text-label sm:col-span-2 lg:col-span-1">
          <span className="text-ink-muted">Baris sesuai filter:</span>
          <span className="font-semibold text-ink">
            {filteredRows.length} kasus
          </span>
        </div>
      </div>

      {downloadStatus && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary-soft px-3.5 py-2.5 text-label text-primary"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span>{downloadStatus}</span>
        </div>
      )}

      {/* Tabel pratinjau data publik */}
      {filteredRows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-canvas p-6 text-center text-label text-ink-muted">
          Tidak ada baris kasus yang cocok dengan kombinasi filter saat ini.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[640px] border-collapse text-left text-label">
            <thead className="border-b border-line bg-canvas text-caption font-semibold text-ink-muted">
              <tr>
                <th scope="col" className="px-3.5 py-3">
                  Level
                </th>
                <th scope="col" className="px-3.5 py-3">
                  Kecamatan
                </th>
                <th scope="col" className="px-3.5 py-3">
                  Dapur SPPG
                </th>
                <th scope="col" className="px-3.5 py-3 text-right">
                  Laporan
                </th>
                <th scope="col" className="px-3.5 py-3 text-right">
                  Tanggapan
                </th>
                <th scope="col" className="px-3.5 py-3">
                  Dibuka
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line bg-surface">
              {filteredRows.map((row) => {
                const hiddenSppg =
                  row.level === "sinyal" || !row.sppg_nama;

                return (
                  <tr key={row.id} className="hover:bg-canvas/60">
                    <td className="px-3.5 py-3">
                      <LevelBadge level={toBadgeLevel(row.level)} />
                    </td>
                    <td className="px-3.5 py-3 font-medium text-ink">
                      {row.kecamatan}
                    </td>
                    <td className="px-3.5 py-3">
                      {hiddenSppg ? (
                        <span className="inline-flex items-center gap-1.5 text-caption text-ink-muted">
                          <EyeOff className="size-3.5 shrink-0" aria-hidden="true" />
                          Disembunyikan hingga terverifikasi
                        </span>
                      ) : (
                        <Link
                          href={`/kasus/${row.id}`}
                          className="font-medium text-primary underline-offset-2 hover:underline"
                        >
                          {row.sppg_nama}
                        </Link>
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-right font-semibold text-ink">
                      {row.jumlah_laporan}
                    </td>
                    <td className="px-3.5 py-3 text-right text-ink-muted">
                      {row.jumlah_tanggapan}
                    </td>
                    <td className="px-3.5 py-3 text-caption text-ink-muted">
                      {formatTanggalWaktu(row.dibuka_at)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
