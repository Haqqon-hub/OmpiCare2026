"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Info,
  Lock,
  MessageSquare,
  Paperclip,
  Send,
  ShieldCheck,
  Upload,
} from "lucide-react";
import type { LevelKasus, SlhsStatus } from "@/lib/supabase/types";
import {
  type DashboardActorClient,
  DashboardHeader,
  DashboardSkeleton,
  EmptyState,
  ErrorBanner,
  LevelBadge,
  SlhsBadge,
  extractApiError,
  formatTanggalWaktu,
  formatUmurKasus,
} from "@/app/(dashboard)/_lib/dashboard-ui";

interface KasusSppgItem {
  id: string;
  sppg_id: string;
  level: LevelKasus;
  jumlah_laporan: number;
  dibuka_at: string;
  ditutup_at: string | null;
  hasil_akhir: string | null;
  ringkasan_tindak_lanjut: string | null;
  sppg?: { nama?: string; kecamatan?: string } | null;
}

interface SppgProfilResponse {
  sppg: {
    id: string;
    kode: string;
    nama: string;
    alamat: string;
    kecamatan: string;
    slhs_status: SlhsStatus;
    slhs_berlaku: string | null;
    skor_kepercayaan: number;
    label_kepercayaan: "Baik" | "Cukup" | "Perlu perhatian";
    level_saat_ini: LevelKasus | "aman";
    badges: string[];
  };
  sekolah_dilayani: Array<{ id: string; nama: string; jenjang: string }>;
}

interface KasusDetailSppg {
  kasus: {
    id: string;
    level: LevelKasus;
    jumlah_laporan: number;
    pelapor_independen: number;
    dibuka_at: string;
    terakhir_laporan_at: string;
    ditutup_at: string | null;
    hasil_akhir: string | null;
    ringkasan_tindak_lanjut: string | null;
    kecamatan: string;
    ringkasan_agregat: {
      kategori: string[];
      gejala: string[];
      estimasi_terdampak_dilaporkan: number;
    };
  };
  tanggapan_sppg: Array<{
    id: string;
    isi: string;
    lampiran: string[];
    created_at: string;
  }>;
  hasil_lab: Array<{
    id: string;
    positif: boolean;
    ringkasan: string;
    is_simulasi: boolean;
    created_at: string;
  }>;
  timeline: Array<{
    id: number;
    aktor_peran: string | null;
    aksi: string;
    dari: string | null;
    ke: string | null;
    alasan: string | null;
    created_at: string;
  }>;
}

const MAKS_TANGGAPAN = 5;

export function SppgDashboardClient({ actor }: { actor: DashboardActorClient }) {
  const [kasusList, setKasusList] = useState<KasusSppgItem[]>([]);
  const [profil, setProfil] = useState<SppgProfilResponse | null>(null);
  const [filterTab, setFilterTab] = useState<"semua" | "aktif" | "selesai">("semua");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<KasusDetailSppg | null>(null);

  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [errorList, setErrorList] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  // State form Hak Jawab
  const [isiHakJawab, setIsiHakJawab] = useState("");
  const [lampiranUrls, setLampiranUrls] = useState<string[]>([]);
  const [lampiranManual, setLampiranManual] = useState("");
  const [uploadingFile, setUploadingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formFeedback, setFormFeedback] = useState<{
    tipe: "sukses" | "error";
    pesan: string;
  } | null>(null);

  const muatDaftar = useCallback(async () => {
    setLoadingList(true);
    setErrorList(null);
    try {
      const reqs: Promise<Response>[] = [fetch("/api/kasus?tab=semua", { cache: "no-store" })];
      if (actor.sppg_id) {
        reqs.push(fetch(`/api/sppg/${actor.sppg_id}`, { cache: "no-store" }));
      }
      const [kasusRes, sppgRes] = await Promise.all(reqs);

      if (!kasusRes.ok) {
        throw new Error(await extractApiError(kasusRes, "Gagal memuat daftar kasus SPPG."));
      }
      const kasusJson = (await kasusRes.json()) as { data?: KasusSppgItem[] };
      const rows = (kasusJson.data ?? []).filter(
        (k) => k.level !== "masuk" && k.level !== "ditolak"
      );
      setKasusList(rows);
      setSelectedId((prev) => (prev && rows.some((r) => r.id === prev) ? prev : rows[0]?.id ?? null));

      if (sppgRes && sppgRes.ok) {
        const sppgJson = (await sppgRes.json()) as SppgProfilResponse;
        setProfil(sppgJson);
      }
    } catch (err) {
      setErrorList(err instanceof Error ? err.message : "Gagal memuat dashboard SPPG.");
    } finally {
      setLoadingList(false);
    }
  }, [actor.sppg_id]);

  const muatDetail = useCallback(async (kasusId: string) => {
    setLoadingDetail(true);
    setErrorDetail(null);
    setFormFeedback(null);
    try {
      const res = await fetch(`/api/kasus/${kasusId}`, { cache: "no-store" });
      if (!res.ok) {
        throw new Error(await extractApiError(res, "Gagal memuat detail kasus."));
      }
      const data = (await res.json()) as KasusDetailSppg;
      setDetail(data);
    } catch (err) {
      setErrorDetail(err instanceof Error ? err.message : "Gagal memuat detail kasus.");
      setDetail(null);
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    void muatDaftar();
  }, [muatDaftar]);

  useEffect(() => {
    if (selectedId) {
      void muatDetail(selectedId);
    } else {
      setDetail(null);
    }
  }, [selectedId, muatDetail]);

  const kasusTersaring = useMemo(() => {
    if (filterTab === "aktif") {
      return kasusList.filter((k) => k.level !== "selesai");
    }
    if (filterTab === "selesai") {
      return kasusList.filter((k) => k.level === "selesai");
    }
    return kasusList;
  }, [kasusList, filterTab]);

  const jumlahKasusAktif = useMemo(
    () => kasusList.filter((k) => k.level !== "selesai").length,
    [kasusList]
  );

  async function handleUploadLampiran(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const mimeMap: Record<string, "jpg" | "png" | "webp" | "pdf"> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "application/pdf": "pdf",
    };
    const ekstensi = mimeMap[file.type];
    if (!ekstensi) {
      setFormFeedback({
        tipe: "error",
        pesan: "Format lampiran harus JPG, PNG, WebP, atau PDF.",
      });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFormFeedback({
        tipe: "error",
        pesan: "Ukuran file maksimal 2 MB.",
      });
      return;
    }

    setUploadingFile(true);
    setFormFeedback(null);
    try {
      const signRes = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bucket: "tanggapan-sppg",
          jenis: "lampiran",
          mime_type: file.type,
          ukuran_bytes: file.size,
          ekstensi,
        }),
      });
      if (!signRes.ok) {
        throw new Error(await extractApiError(signRes, "Gagal menyiapkan unggahan file."));
      }
      const signData = (await signRes.json()) as {
        signed_url: string;
        public_url: string | null;
      };

      const putRes = await fetch(signData.signed_url, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error("Gagal mengunggah lampiran ke penyimpanan.");
      }
      if (signData.public_url) {
        setLampiranUrls((prev) => [...prev, signData.public_url as string].slice(0, 5));
      }
    } catch (err) {
      setFormFeedback({
        tipe: "error",
        pesan: err instanceof Error ? err.message : "Gagal mengunggah lampiran.",
      });
    } finally {
      setUploadingFile(false);
    }
  }

  function handleTambahUrlManual() {
    const bersih = lampiranManual.trim();
    if (!bersih) return;
    if (!bersih.startsWith("http://") && !bersih.startsWith("https://")) {
      setFormFeedback({
        tipe: "error",
        pesan: "URL lampiran harus diawali http:// atau https://.",
      });
      return;
    }
    setLampiranUrls((prev) => [...prev, bersih].slice(0, 5));
    setLampiranManual("");
    setFormFeedback(null);
  }

  async function handleKirimHakJawab(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;

    const isi = isiHakJawab.trim();
    if (isi.length < 10) {
      setFormFeedback({
        tipe: "error",
        pesan: "Isi hak jawab minimal 10 karakter agar penjelasan dapat dipahami publik.",
      });
      return;
    }

    setSubmitting(true);
    setFormFeedback(null);
    try {
      const res = await fetch(`/api/kasus/${selectedId}/tanggapan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isi,
          lampiran: lampiranUrls,
        }),
      });
      if (!res.ok) {
        throw new Error(await extractApiError(res, "Gagal mengirim hak jawab."));
      }
      const json = (await res.json()) as {
        skor_kepercayaan_sppg?: number;
        pesan?: string;
      };

      setIsiHakJawab("");
      setLampiranUrls([]);
      setFormFeedback({
        tipe: "sukses",
        pesan:
          json.pesan ??
          `Hak jawab terkirim. Skor kepercayaan terkini: ${json.skor_kepercayaan_sppg ?? "-"}`,
      });
      await Promise.all([muatDaftar(), muatDetail(selectedId)]);
    } catch (err) {
      setFormFeedback({
        tipe: "error",
        pesan: err instanceof Error ? err.message : "Gagal mengirim hak jawab.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const bolehKirimHakJawab = actor.peran === "sppg";
  const sisaKuotaTanggapan = detail
    ? Math.max(0, MAKS_TANGGAPAN - detail.tanggapan_sppg.length)
    : MAKS_TANGGAPAN;

  return (
    <div className="min-h-screen bg-canvas">
      <DashboardHeader
        actor={actor}
        judul={profil ? profil.sppg.nama : "Dashboard Dapur SPPG"}
        subjudul="Pantau kasus terkait dapur dan kirim hak jawab resmi disertai bukti tindak lanjut."
      />

      <main className="mx-auto max-w-[1200px] space-y-6 px-4 py-6">
        {errorList && <ErrorBanner pesan={errorList} onRetry={muatDaftar} />}

        {/* Banner perlindungan privasi pelapor */}
        <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary-soft p-4 text-sm text-primary">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Sesuai prinsip perlindungan pelapor, dapur SPPG hanya menerima ringkasan agregat
            kasus (tanpa identitas pelapor, sekolah asal pelapor, atau waktu kirim per laporan).
            Hak jawab Anda tampil langsung dan adil di halaman kasus, serta respons cepat (&lt; 24
            jam) menambah skor kepercayaan dapur.
          </p>
        </div>

        {loadingList ? (
          <DashboardSkeleton />
        ) : (
          <>
            {/* Kartu ringkasan bento */}
            <section
              aria-label="Ringkasan dapur SPPG"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                  Skor Kepercayaan
                </p>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-display text-3xl font-bold tabular-nums text-ink">
                    {profil ? profil.sppg.skor_kepercayaan : "-"}
                  </span>
                  {profil && (
                    <span className="text-sm font-semibold text-primary">
                      · {profil.sppg.label_kepercayaan}
                    </span>
                  )}
                </div>
                <Link
                  href="/metodologi"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <span>Bagaimana skor dihitung?</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                  Status SLHS
                </p>
                <div className="mt-2.5">
                  {profil ? (
                    <SlhsBadge status={profil.sppg.slhs_status} />
                  ) : (
                    <span className="text-sm text-ink-muted">Akun belum terhubung SPPG</span>
                  )}
                </div>
                {profil?.sppg.slhs_berlaku && (
                  <p className="mt-2 text-xs text-ink-muted">
                    Berlaku s.d. {profil.sppg.slhs_berlaku}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                  Kasus Perlu Perhatian
                </p>
                <p className="mt-2 font-display text-3xl font-bold tabular-nums text-ink">
                  {jumlahKasusAktif}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Dari total {kasusList.length} kasus (level ≥ Sinyal)
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                  Sekolah Dilayani
                </p>
                <p className="mt-2 font-display text-3xl font-bold tabular-nums text-ink">
                  {profil ? profil.sekolah_dilayani.length : "-"}
                </p>
                {profil && (
                  <Link
                    href={`/sppg/${profil.sppg.id}`}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <span>Lihat profil publik</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </section>

            {/* Badge yang dapat dibuktikan */}
            {profil && profil.sppg.badges.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {profil.sppg.badges.map((badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary-soft px-3 py-1 text-xs font-medium text-primary"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{badge}</span>
                  </span>
                ))}
              </div>
            )}

            {/* Layout 2 kolom: Daftar kasus + Detail & Hak Jawab */}
            {kasusList.length === 0 ? (
              <EmptyState
                judul="Belum ada kasus untuk dapur ini"
                deskripsi="Saat ini belum ada kasus dengan level Sinyal atau lebih tinggi yang terkait dengan dapur SPPG Anda."
              />
            ) : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Daftar kasus */}
                <section
                  aria-label="Daftar kasus SPPG"
                  className="space-y-3 lg:col-span-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-semibold text-ink">
                      Kasus Terkait
                    </h2>
                    <div className="flex rounded-xl border border-line bg-surface p-1">
                      {(["semua", "aktif", "selesai"] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setFilterTab(tab)}
                          className={`min-h-[36px] rounded-lg px-3 text-xs font-medium capitalize transition-colors ${
                            filterTab === tab
                              ? "bg-primary text-white"
                              : "text-ink-muted hover:text-ink"
                          }`}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {kasusTersaring.map((item) => {
                      const terpilih = item.id === selectedId;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedId(item.id)}
                          className={`w-full rounded-2xl border p-4 text-left transition-all focus:outline-none focus:ring-2 focus:ring-primary ${
                            terpilih
                              ? "border-primary bg-primary-soft/40 shadow-card"
                              : "border-line bg-surface hover:border-primary/40"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <LevelBadge level={item.level} />
                            <span className="text-xs text-ink-muted">
                              {formatUmurKasus(item.dibuka_at)}
                            </span>
                          </div>
                          <p className="mt-2.5 text-sm font-semibold text-ink">
                            {item.sppg?.nama ? `${item.sppg.nama} · ` : ""}
                            {item.jumlah_laporan} laporan agregat
                          </p>
                          <p className="mt-1 text-xs text-ink-muted">
                            Dibuka {formatTanggalWaktu(item.dibuka_at)}
                            {item.hasil_akhir ? ` · Hasil: ${item.hasil_akhir.replace(/_/g, " ")}` : ""}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Panel detail & hak jawab */}
                <section
                  aria-label="Detail kasus dan hak jawab"
                  className="lg:col-span-7"
                >
                  {errorDetail && (
                    <ErrorBanner
                      pesan={errorDetail}
                      onRetry={selectedId ? () => muatDetail(selectedId) : undefined}
                    />
                  )}

                  {loadingDetail ? (
                    <div className="h-96 animate-pulse rounded-2xl border border-line bg-surface p-6" />
                  ) : detail ? (
                    <div className="space-y-6 rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
                      {/* Header kasus */}
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <LevelBadge level={detail.kasus.level} />
                            <span className="text-xs text-ink-muted">
                              Kecamatan {detail.kasus.kecamatan}
                            </span>
                          </div>
                          <h2 className="mt-2 font-display text-lg font-bold text-ink">
                            Ringkasan Agregat Kasus
                          </h2>
                          <p className="text-xs text-ink-muted">
                            Dibuka {formatTanggalWaktu(detail.kasus.dibuka_at)} ·{" "}
                            {detail.kasus.jumlah_laporan} laporan ({detail.kasus.pelapor_independen}{" "}
                            pelapor independen)
                          </p>
                        </div>
                        <Link
                          href={`/kasus/${detail.kasus.id}`}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-xs font-medium text-ink hover:bg-canvas"
                        >
                          <span>Lihat halaman publik</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>

                      {/* Ringkasan kategori & gejala */}
                      <div className="grid grid-cols-1 gap-3 rounded-xl bg-canvas p-4 sm:grid-cols-3">
                        <div>
                          <p className="text-xs font-medium text-ink-muted">Kategori Keluhan</p>
                          <p className="mt-1 text-sm font-semibold text-ink">
                            {detail.kasus.ringkasan_agregat.kategori.length > 0
                              ? detail.kasus.ringkasan_agregat.kategori
                                  .map((k) => k.replace(/_/g, " "))
                                  .join(", ")
                              : "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-ink-muted">Gejala Dilaporkan</p>
                          <p className="mt-1 text-sm font-semibold text-ink">
                            {detail.kasus.ringkasan_agregat.gejala.length > 0
                              ? detail.kasus.ringkasan_agregat.gejala.join(", ")
                              : "Tidak ada gejala khusus"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-ink-muted">Estimasi Terdampak</p>
                          <p className="mt-1 text-sm font-semibold tabular-nums text-ink">
                            {detail.kasus.ringkasan_agregat.estimasi_terdampak_dilaporkan} siswa
                          </p>
                        </div>
                      </div>

                      {detail.kasus.ringkasan_tindak_lanjut && (
                        <div className="rounded-xl border border-line bg-surface p-3.5 text-sm">
                          <span className="font-semibold text-ink">Tindak lanjut tercatat: </span>
                          <span className="text-ink-muted">
                            {detail.kasus.ringkasan_tindak_lanjut}
                          </span>
                        </div>
                      )}

                      {/* Daftar Hak Jawab SPPG */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
                            <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
                            <span>Hak Jawab Dapur ({detail.tanggapan_sppg.length}/{MAKS_TANGGAPAN})</span>
                          </h3>
                        </div>

                        {detail.tanggapan_sppg.length === 0 ? (
                          <p className="rounded-xl border border-dashed border-line p-4 text-sm text-ink-muted">
                            Belum ada tanggapan resmi dari dapur pada kasus ini.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {detail.tanggapan_sppg.map((t) => (
                              <article
                                key={t.id}
                                className="rounded-xl border border-line border-l-4 border-l-primary bg-canvas p-4"
                              >
                                <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                                  <span className="font-semibold text-primary">Tanggapan Dapur</span>
                                  <span>{formatTanggalWaktu(t.created_at)}</span>
                                </div>
                                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink">
                                  {t.isi}
                                </p>
                                {t.lampiran.length > 0 && (
                                  <div className="mt-3 flex flex-wrap gap-2">
                                    {t.lampiran.map((url, idx) => (
                                      <a
                                        key={`${t.id}-lamp-${idx}`}
                                        href={url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-medium text-primary hover:underline"
                                      >
                                        <Paperclip className="h-3 w-3" aria-hidden="true" />
                                        <span>Lampiran {idx + 1}</span>
                                      </a>
                                    ))}
                                  </div>
                                )}
                              </article>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Form Hak Jawab */}
                      <div className="border-t border-line pt-5">
                        <h3 className="font-display text-base font-semibold text-ink">
                          Kirim Hak Jawab & Bukti Perbaikan
                        </h3>

                        {!bolehKirimHakJawab ? (
                          <div className="mt-2 flex items-start gap-2 rounded-xl border border-line bg-canvas p-3 text-xs text-ink-muted">
                            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>
                              Anda sedang meninjau dengan akun <strong>{actor.peran}</strong>.
                              Pengiriman hak jawab hanya aktif untuk akun pengelola dapur SPPG.
                            </span>
                          </div>
                        ) : sisaKuotaTanggapan === 0 ? (
                          <p className="mt-2 rounded-xl bg-warning-soft p-3 text-xs font-medium text-warning">
                            Batas maksimal 5 tanggapan hak jawab untuk kasus ini telah tercapai.
                          </p>
                        ) : (
                          <form onSubmit={handleKirimHakJawab} className="mt-3 space-y-4">
                            {formFeedback && (
                              <div
                                role="status"
                                className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
                                  formFeedback.tipe === "sukses"
                                    ? "border-primary/30 bg-primary-soft text-primary"
                                    : "border-danger/30 bg-danger-soft text-danger"
                                }`}
                              >
                                <CheckCircle2
                                  className="mt-0.5 h-4 w-4 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{formFeedback.pesan}</span>
                              </div>
                            )}

                            <div>
                              <label
                                htmlFor="isi-hak-jawab"
                                className="block text-sm font-medium text-ink"
                              >
                                Penjelasan & langkah perbaikan dapur (minimal 10 karakter)
                              </label>
                              <textarea
                                id="isi-hak-jawab"
                                rows={4}
                                maxLength={2000}
                                value={isiHakJawab}
                                onChange={(e) => setIsiHakJawab(e.target.value)}
                                placeholder="Jelaskan kronologi dari sisi dapur, pemeriksaan bahan/suhu, serta langkah perbaikan atau hasil uji lab internal..."
                                className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
                                required
                              />
                              <p className="mt-1 text-right text-xs text-ink-muted">
                                {isiHakJawab.length} / 2000 karakter · Sisa kuota tanggapan:{" "}
                                {sisaKuotaTanggapan}
                              </p>
                            </div>

                            {/* Lampiran bukti */}
                            <div className="space-y-2 rounded-xl border border-line bg-canvas p-3.5">
                              <p className="text-xs font-medium text-ink">
                                Lampiran bukti opsional (maks. 5 file: foto dapur, sertifikat, atau
                                hasil lab internal)
                              </p>
                              <div className="flex flex-wrap items-center gap-2">
                                <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-canvas focus-within:ring-2 focus-within:ring-primary">
                                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>
                                    {uploadingFile ? "Mengunggah..." : "Unggah File (JPG/PNG/PDF)"}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,application/pdf"
                                    onChange={handleUploadLampiran}
                                    disabled={uploadingFile || lampiranUrls.length >= 5}
                                    className="sr-only"
                                  />
                                </label>
                              </div>

                              <div className="flex flex-col gap-2 sm:flex-row">
                                <input
                                  type="url"
                                  value={lampiranManual}
                                  onChange={(e) => setLampiranManual(e.target.value)}
                                  placeholder="Atau tempel tautan bukti https://..."
                                  aria-label="Tautan bukti lampiran"
                                  className="min-h-[44px] flex-1 rounded-xl border border-line bg-surface px-3 text-xs text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
                                />
                                <button
                                  type="button"
                                  onClick={handleTambahUrlManual}
                                  disabled={lampiranUrls.length >= 5}
                                  className="min-h-[44px] rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-canvas disabled:opacity-50"
                                >
                                  Tambah URL
                                </button>
                              </div>

                              {lampiranUrls.length > 0 && (
                                <ul className="space-y-1 pt-1">
                                  {lampiranUrls.map((url, idx) => (
                                    <li
                                      key={`${url}-${idx}`}
                                      className="flex items-center justify-between gap-2 rounded-lg bg-surface px-2.5 py-1.5 text-xs"
                                    >
                                      <span className="truncate text-primary">{url}</span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setLampiranUrls((prev) =>
                                            prev.filter((_, i) => i !== idx)
                                          )
                                        }
                                        className="shrink-0 font-medium text-danger hover:underline"
                                      >
                                        Hapus
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>

                            <button
                              type="submit"
                              disabled={submitting || uploadingFile}
                              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-cta px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-cta-hover focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60 sm:w-auto"
                            >
                              <Send className="h-4 w-4" aria-hidden="true" />
                              <span>{submitting ? "Mengirim..." : "Kirim Hak Jawab"}</span>
                            </button>
                          </form>
                        )}
                      </div>

                      {/* Timeline status */}
                      {detail.timeline.length > 0 && (
                        <div className="border-t border-line pt-5">
                          <h3 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
                            <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
                            <span>Riwayat Status Kasus</span>
                          </h3>
                          <ol className="mt-3 space-y-2.5 border-l-2 border-line pl-4">
                            {detail.timeline.map((log) => (
                              <li key={log.id} className="text-xs">
                                <p className="font-semibold text-ink">
                                  {log.aksi.replace(/_/g, " ")}{" "}
                                  {log.ke ? `→ ${log.ke}` : ""}
                                </p>
                                {log.alasan && (
                                  <p className="mt-0.5 text-ink-muted">{log.alasan}</p>
                                )}
                                <p className="mt-0.5 text-[11px] text-ink-muted">
                                  {log.aktor_peran ? `Oleh ${log.aktor_peran} · ` : ""}
                                  {formatTanggalWaktu(log.created_at)}
                                </p>
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                    </div>
                  ) : (
                    <EmptyState
                      judul="Pilih kasus di sebelah kiri"
                      deskripsi="Klik salah satu kasus untuk melihat ringkasan agregat dan mengirim hak jawab dapur."
                    />
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
