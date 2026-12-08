"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  FlaskConical,
  Lock,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { bolehEksekusi } from "@/lib/level";
import type { LevelKasus, ModerasiStatus } from "@/lib/supabase/types";
import {
  type DashboardActorClient,
  DashboardHeader,
  DashboardSkeleton,
  EmptyState,
  ErrorBanner,
  LevelBadge,
  extractApiError,
  formatTanggalWaktu,
  formatUmurKasus,
} from "@/app/(dashboard)/_lib/dashboard-ui";

interface KasusAdminItem {
  id: string;
  sppg_id: string;
  level: LevelKasus;
  skor_total: number;
  jumlah_laporan: number;
  pelapor_independen: number;
  menunggu_admin: boolean;
  dibuka_at: string;
  ditutup_at: string | null;
  hasil_akhir: string | null;
  sppg?: {
    id: string;
    kode: string;
    nama: string;
    kecamatan: string;
    slhs_status: string;
    skor_kepercayaan: number;
  } | null;
}

interface PersetujuanPendingItem {
  id: string;
  kasus_id: string;
  aksi: LevelKasus;
  hasil_akhir: string | null;
  alasan: string;
  diajukan_oleh: string;
  status: string;
  created_at: string;
  kasus?: {
    id: string;
    level: LevelKasus;
    jumlah_laporan: number;
    sppg?: { nama?: string; kecamatan?: string } | null;
  } | null;
}

interface BuktiAdmin {
  id: string;
  laporan_id: string;
  jenis: "foto" | "medis";
  path_private: string;
  path_public: string | null;
  moderasi: ModerasiStatus;
  catatan_moderasi: string | null;
  signed_private_url: string | null;
  public_url: string | null;
}

interface LaporanAdmin {
  id: string;
  kode_lacak: string;
  tingkat: string;
  kategori: string[];
  gejala: string[];
  jumlah_terdampak: number | null;
  waktu_makan: string;
  catatan: string | null;
  ada_bukti_medis: boolean;
  jarak_km: number | null;
  skor: number;
  duplikat: boolean;
  created_at: string;
  sekolah: { id: string; nama: string; npsn: string } | null;
  pelapor_terlindung: {
    peran: string;
    phone_mask: string;
    kelas: string | null;
  };
  bukti: BuktiAdmin[];
}

interface DetailKasusAdmin {
  kasus: {
    id: string;
    level: LevelKasus;
    skor_total?: number;
    jumlah_laporan: number;
    pelapor_independen: number;
    menunggu_admin?: boolean;
    dibuka_at: string;
    terakhir_laporan_at: string;
    ditutup_at: string | null;
    hasil_akhir: string | null;
    ringkasan_tindak_lanjut: string | null;
    kecamatan: string;
    sppg: {
      id: string;
      kode: string;
      nama: string;
      alamat: string;
      kecamatan: string;
      slhs_status: string;
      skor_kepercayaan: number;
    } | null;
  };
  tanggapan_sppg: Array<{
    id: string;
    isi: string;
    lampiran: string[];
    disembunyikan: boolean;
    alasan_sembunyi: string | null;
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
  admin_detail?: {
    laporan_masuk: LaporanAdmin[];
    konfirmasi: Array<{
      id: string;
      peran: string;
      catatan: string | null;
      created_at: string;
    }>;
    persetujuan: Array<{
      id: string;
      aksi: LevelKasus;
      hasil_akhir: string | null;
      alasan: string;
      diajukan_oleh: string;
      disetujui_oleh: string | null;
      status: string;
      created_at: string;
    }>;
  };
}

interface IdentitasTerbuka {
  kode_lacak: string;
  peran: string;
  nama_tampil: string | null;
  phone_mask: string | null;
  email_terdaftar: string | null;
  kelas: string | null;
}

export function AdminDashboardClient({ actor }: { actor: DashboardActorClient }) {
  const isAdmin = actor.peran === "admin";
  const isPuskesmas = actor.peran === "puskesmas";

  const [tabAntrean, setTabAntrean] = useState<"aktif" | "selesai" | "semua">("aktif");
  const [levelFilter, setLevelFilter] = useState<string>("");
  const [kasusList, setKasusList] = useState<KasusAdminItem[]>([]);
  const [persetujuanList, setPersetujuanList] = useState<PersetujuanPendingItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<DetailKasusAdmin | null>(null);
  const [subTab, setSubTab] = useState<"laporan" | "status" | "hak_jawab">("laporan");

  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [errorList, setErrorList] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [aksiFeedback, setAksiFeedback] = useState<{
    tipe: "sukses" | "peringatan" | "error";
    pesan: string;
  } | null>(null);

  // State moderasi bukti & buka identitas
  const [catatanBukti, setCatatanBukti] = useState<Record<string, string>>({});
  const [bukaIdLaporan, setBukaIdLaporan] = useState<string | null>(null);
  const [alasanBukaId, setAlasanBukaId] = useState("");
  const [hasilIdentitas, setHasilIdentitas] = useState<Record<string, IdentitasTerbuka>>({});

  // State konfirmasi (khusus puskesmas)
  const [catatanKonfirmasi, setCatatanKonfirmasi] = useState("");

  // State ubah status kasus (khusus admin)
  const [targetLevel, setTargetLevel] = useState<LevelKasus>("waspada");
  const [alasanStatus, setAlasanStatus] = useState("");
  const [kategoriPenolakan, setKategoriPenolakan] = useState<
    "tidak_cukup_bukti" | "terindikasi_palsu"
  >("tidak_cukup_bukti");
  const [hasilAkhir, setHasilAkhir] = useState<
    "perbaikan_selesai" | "terbukti" | "tidak_terbukti"
  >("perbaikan_selesai");
  const [ringkasanTindakLanjut, setRingkasanTindakLanjut] = useState("");

  // State input hasil lab simulasi
  const [labPositif, setLabPositif] = useState<"positif" | "negatif">("negatif");
  const [ringkasanLab, setRingkasanLab] = useState("");

  // State moderasi tanggapan SPPG
  const [moderasiTanggapanId, setModerasiTanggapanId] = useState<string | null>(null);
  const [alasanModerasiTanggapan, setAlasanModerasiTanggapan] = useState("");

  const [busyAksi, setBusyAksi] = useState<string | null>(null);

  const muatAntrean = useCallback(async () => {
    setLoadingList(true);
    setErrorList(null);
    try {
      const qs = new URLSearchParams({ tab: tabAntrean });
      if (levelFilter) qs.set("level", levelFilter);

      const reqs: Promise<Response>[] = [
        fetch(`/api/kasus?${qs.toString()}`, { cache: "no-store" }),
      ];
      if (isAdmin) {
        reqs.push(fetch("/api/persetujuan?status=pending", { cache: "no-store" }));
      }

      const [kasusRes, persetujuanRes] = await Promise.all(reqs);
      if (!kasusRes.ok) {
        throw new Error(await extractApiError(kasusRes, "Gagal memuat antrean kasus."));
      }
      const kasusJson = (await kasusRes.json()) as { data?: KasusAdminItem[] };
      const rows = kasusJson.data ?? [];
      setKasusList(rows);
      setSelectedId((prev) =>
        prev && rows.some((r) => r.id === prev) ? prev : rows[0]?.id ?? null
      );

      if (persetujuanRes && persetujuanRes.ok) {
        const pJson = (await persetujuanRes.json()) as {
          data?: PersetujuanPendingItem[];
        };
        setPersetujuanList(pJson.data ?? []);
      }
    } catch (err) {
      setErrorList(err instanceof Error ? err.message : "Gagal memuat antrean.");
    } finally {
      setLoadingList(false);
    }
  }, [tabAntrean, levelFilter, isAdmin]);

  const muatDetail = useCallback(async (kasusId: string) => {
    setLoadingDetail(true);
    setErrorDetail(null);
    try {
      const res = await fetch(`/api/kasus/${kasusId}`, { cache: "no-store" });
      if (!res.ok) {
        throw new Error(await extractApiError(res, "Gagal memuat detail kasus."));
      }
      const json = (await res.json()) as DetailKasusAdmin;
      setDetail(json);
    } catch (err) {
      setErrorDetail(err instanceof Error ? err.message : "Gagal memuat detail kasus.");
      setDetail(null);
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    void muatAntrean();
  }, [muatAntrean]);

  useEffect(() => {
    if (selectedId) {
      setAksiFeedback(null);
      setBukaIdLaporan(null);
      setModerasiTanggapanId(null);
      void muatDetail(selectedId);
    } else {
      setDetail(null);
    }
  }, [selectedId, muatDetail]);

  const ringkasan = useMemo(() => {
    const menunggu = kasusList.filter((k) => k.menunggu_admin).length;
    const waspadaTerkonf = kasusList.filter(
      (k) => k.level === "waspada" || k.level === "terkonfirmasi"
    ).length;
    return {
      total: kasusList.length,
      menunggu,
      waspadaTerkonf,
      pendingDuaAdmin: persetujuanList.length,
    };
  }, [kasusList, persetujuanList]);

  const butuhDuaAdminUntukTarget = useMemo(() => {
    if (!detail) return false;
    const jenis =
      targetLevel === "ditolak" ? "tolak" : targetLevel === "selesai" ? "tutup" : "ubah";
    return !bolehEksekusi(
      { jenis, levelKasus: detail.kasus.level },
      [actor.userId]
    );
  }, [detail, targetLevel, actor.userId]);

  async function refreshSemua() {
    await muatAntrean();
    if (selectedId) await muatDetail(selectedId);
  }

  async function handleSetujuiDuaAdmin(persetujuanId: string) {
    setBusyAksi(`setuju-${persetujuanId}`);
    setAksiFeedback(null);
    try {
      const res = await fetch(`/api/persetujuan/${persetujuanId}/setujui`, {
        method: "POST",
      });
      if (!res.ok) {
        throw new Error(await extractApiError(res, "Gagal menyetujui aksi ganda."));
      }
      const json = (await res.json()) as { pesan?: string };
      setAksiFeedback({
        tipe: "sukses",
        pesan: json.pesan ?? "Persetujuan admin kedua (2/2) berhasil dijalankan.",
      });
      await refreshSemua();
    } catch (err) {
      setAksiFeedback({
        tipe: "error",
        pesan: err instanceof Error ? err.message : "Gagal menyetujui pengajuan.",
      });
    } finally {
      setBusyAksi(null);
    }
  }

  async function handleModerasiBukti(buktiId: string, status: "disetujui" | "ditolak") {
    setBusyAksi(`bukti-${buktiId}`);
    setAksiFeedback(null);
    try {
      const res = await fetch(`/api/bukti/${buktiId}/moderasi`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          moderasi: status,
          catatan_moderasi: catatanBukti[buktiId]?.trim() || null,
        }),
      });
      if (!res.ok) {
        throw new Error(await extractApiError(res, "Gagal memoderasi bukti."));
      }
      const json = (await res.json()) as { pesan?: string };
      setAksiFeedback({
        tipe: "sukses",
        pesan: json.pesan ?? `Bukti berhasil ${status}.`,
      });
      if (selectedId) await muatDetail(selectedId);
    } catch (err) {
      setAksiFeedback({
        tipe: "error",
        pesan: err instanceof Error ? err.message : "Gagal memoderasi bukti.",
      });
    } finally {
      setBusyAksi(null);
    }
  }

  async function handleBukaIdentitas(e: React.FormEvent, laporanId: string) {
    e.preventDefault();
    if (alasanBukaId.trim().length < 10) {
      setAksiFeedback({
        tipe: "error",
        pesan: "Alasan pembukaan identitas wajib minimal 10 karakter.",
      });
      return;
    }
    setBusyAksi(`buka-${laporanId}`);
    setAksiFeedback(null);
    try {
      const res = await fetch(`/api/laporan/${laporanId}/buka-identitas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alasan: alasanBukaId.trim() }),
      });
      if (!res.ok) {
        throw new Error(await extractApiError(res, "Gagal membuka identitas pelapor."));
      }
      const json = (await res.json()) as {
        kode_lacak: string;
        identitas_terbatas: Omit<IdentitasTerbuka, "kode_lacak">;
      };
      setHasilIdentitas((prev) => ({
        ...prev,
        [laporanId]: { kode_lacak: json.kode_lacak, ...json.identitas_terbatas },
      }));
      setBukaIdLaporan(null);
      setAlasanBukaId("");
      setAksiFeedback({
        tipe: "peringatan",
        pesan: `Akses identitas terbatas untuk ${json.kode_lacak} telah dicatat permanen di Audit Log.`,
      });
      if (selectedId) await muatDetail(selectedId);
    } catch (err) {
      setAksiFeedback({
        tipe: "error",
        pesan: err instanceof Error ? err.message : "Gagal membuka identitas.",
      });
    } finally {
      setBusyAksi(null);
    }
  }

  async function handleKirimKonfirmasi(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setBusyAksi("konfirmasi");
    setAksiFeedback(null);
    try {
      const res = await fetch(`/api/kasus/${selectedId}/konfirmasi`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catatan: catatanKonfirmasi.trim() || null }),
      });
      if (!res.ok) {
        throw new Error(await extractApiError(res, "Gagal mengirim konfirmasi."));
      }
      const json = (await res.json()) as { pesan?: string };
      setCatatanKonfirmasi("");
      setAksiFeedback({
        tipe: "sukses",
        pesan: json.pesan ?? "Konfirmasi Puskesmas tercatat.",
      });
      await refreshSemua();
    } catch (err) {
      setAksiFeedback({
        tipe: "error",
        pesan: err instanceof Error ? err.message : "Gagal mengirim konfirmasi.",
      });
    } finally {
      setBusyAksi(null);
    }
  }

  async function handleUbahStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    if (alasanStatus.trim().length < 5) {
      setAksiFeedback({
        tipe: "error",
        pesan: "Alasan perubahan status wajib diisi minimal 5 karakter.",
      });
      return;
    }

    setBusyAksi("ubah-status");
    setAksiFeedback(null);
    try {
      const payload: Record<string, unknown> = {
        ke: targetLevel,
        alasan: alasanStatus.trim(),
      };
      if (targetLevel === "ditolak") {
        payload.kategori_penolakan = kategoriPenolakan;
      }
      if (targetLevel === "selesai") {
        payload.hasil_akhir = hasilAkhir;
        if (ringkasanTindakLanjut.trim()) {
          payload.ringkasan_tindak_lanjut = ringkasanTindakLanjut.trim();
        }
      }

      const res = await fetch(`/api/kasus/${selectedId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error(await extractApiError(res, "Gagal mengubah status kasus."));
      }
      const json = (await res.json()) as {
        menunggu_persetujuan_kedua?: boolean;
        pesan?: string;
      };

      setAlasanStatus("");
      setRingkasanTindakLanjut("");
      setAksiFeedback({
        tipe: json.menunggu_persetujuan_kedua ? "peringatan" : "sukses",
        pesan: json.pesan ?? "Status kasus diperbarui.",
      });
      await refreshSemua();
    } catch (err) {
      setAksiFeedback({
        tipe: "error",
        pesan: err instanceof Error ? err.message : "Gagal mengubah status.",
      });
    } finally {
      setBusyAksi(null);
    }
  }

  async function handleInputLab(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    if (ringkasanLab.trim().length < 5) {
      setAksiFeedback({
        tipe: "error",
        pesan: "Ringkasan hasil laboratorium minimal 5 karakter.",
      });
      return;
    }
    setBusyAksi("input-lab");
    setAksiFeedback(null);
    try {
      const res = await fetch(`/api/kasus/${selectedId}/lab`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          positif: labPositif === "positif",
          ringkasan: ringkasanLab.trim(),
        }),
      });
      if (!res.ok) {
        throw new Error(await extractApiError(res, "Gagal menyimpan hasil lab."));
      }
      const json = (await res.json()) as { pesan?: string };
      setRingkasanLab("");
      setAksiFeedback({
        tipe: "sukses",
        pesan: json.pesan ?? "Hasil laboratorium simulasi tersimpan.",
      });
      await refreshSemua();
    } catch (err) {
      setAksiFeedback({
        tipe: "error",
        pesan: err instanceof Error ? err.message : "Gagal menyimpan hasil lab.",
      });
    } finally {
      setBusyAksi(null);
    }
  }

  async function handleModerasiTanggapan(
    e: React.FormEvent,
    tanggapanId: string,
    disembunyikanBaru: boolean
  ) {
    e.preventDefault();
    if (alasanModerasiTanggapan.trim().length < 5) {
      setAksiFeedback({
        tipe: "error",
        pesan: "Alasan moderasi tanggapan minimal 5 karakter.",
      });
      return;
    }
    setBusyAksi(`tanggapan-${tanggapanId}`);
    setAksiFeedback(null);
    try {
      const res = await fetch(`/api/tanggapan/${tanggapanId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          disembunyikan: disembunyikanBaru,
          alasan: alasanModerasiTanggapan.trim(),
        }),
      });
      if (!res.ok) {
        throw new Error(await extractApiError(res, "Gagal memoderasi tanggapan."));
      }
      const json = (await res.json()) as { pesan?: string };
      setModerasiTanggapanId(null);
      setAlasanModerasiTanggapan("");
      setAksiFeedback({
        tipe: "sukses",
        pesan: json.pesan ?? "Status moderasi tanggapan diperbarui.",
      });
      if (selectedId) await muatDetail(selectedId);
    } catch (err) {
      setAksiFeedback({
        tipe: "error",
        pesan: err instanceof Error ? err.message : "Gagal memoderasi tanggapan.",
      });
    } finally {
      setBusyAksi(null);
    }
  }

  return (
    <div className="min-h-screen bg-canvas">
      <DashboardHeader
        actor={actor}
        judul="Dashboard Admin & Verifikasi"
        subjudul="Antrean kasus prioritas skor tertinggi, moderasi bukti, hasil lab simulasi, dan persetujuan 2 admin."
      />

      <main className="mx-auto max-w-[1200px] space-y-6 px-4 py-6">
        {errorList && <ErrorBanner pesan={errorList} onRetry={muatAntrean} />}

        {/* Ringkasan bento */}
        <section
          aria-label="Ringkasan antrean admin"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              Kasus Ditampilkan
            </p>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums text-ink">
              {ringkasan.total}
            </p>
            <p className="mt-1 text-xs text-ink-muted">Diurutkan skor 24 jam tertinggi</p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              Menunggu Persetujuan Admin
            </p>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums text-warning">
              {ringkasan.menunggu}
            </p>
            <p className="mt-1 text-xs text-ink-muted">Sudah ada konfirmasi sekolah/guru</p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              Waspada & Terkonfirmasi
            </p>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums text-danger">
              {ringkasan.waspadaTerkonf}
            </p>
            <p className="mt-1 text-xs text-ink-muted">Nama dapur tampil ke publik</p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              Persetujuan Ganda (1/2)
            </p>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums text-ink">
              {isAdmin ? ringkasan.pendingDuaAdmin : "-"}
            </p>
            {isAdmin && (
              <Link
                href="/admin/audit"
                className="mt-1 inline-block text-xs font-medium text-primary hover:underline"
              >
                Buka Audit Log permanen →
              </Link>
            )}
          </div>
        </section>

        {/* Antrean Persetujuan 2 Admin (khusus Admin) */}
        {isAdmin && persetujuanList.length > 0 && (
          <section
            aria-label="Persetujuan dua admin menunggu"
            className="rounded-2xl border border-warning/30 bg-warning-soft p-5 shadow-card"
          >
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-warning" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-ink">
                Menunggu Persetujuan Admin Kedua (1/2)
              </h2>
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              Menolak kasus ≥ Waspada atau menutup kasus Terkonfirmasi membutuhkan 2 admin
              berbeda.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              {persetujuanList.map((p) => {
                const pengajuSama = p.diajukan_oleh === actor.userId;
                return (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-warning/25 bg-surface p-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-warning">
                          Ajukan: {p.kasus?.level ?? "-"} → {p.aksi}
                        </span>
                        <span className="text-[11px] text-ink-muted">
                          {formatTanggalWaktu(p.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-ink">
                        {p.kasus?.sppg?.nama ?? "Dapur SPPG"}{" "}
                        {p.kasus?.sppg?.kecamatan ? `(${p.kasus.sppg.kecamatan})` : ""}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">Alasan: {p.alasan}</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedId(p.kasus_id)}
                        className="min-h-[44px] rounded-xl border border-line px-3 py-2 text-xs font-medium text-ink hover:bg-canvas"
                      >
                        Lihat Kasus
                      </button>
                      <button
                        type="button"
                        disabled={pengajuSama || busyAksi === `setuju-${p.id}`}
                        onClick={() => handleSetujuiDuaAdmin(p.id)}
                        title={
                          pengajuSama
                            ? "Pengaju tidak boleh menyetujui pengajuannya sendiri"
                            : "Setujui sebagai admin kedua"
                        }
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-cta px-4 py-2 text-xs font-semibold text-ink hover:bg-cta-hover disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <UserCheck className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {pengajuSama
                            ? "Menunggu admin lain"
                            : busyAksi === `setuju-${p.id}`
                            ? "Memproses..."
                            : "Setujui (2/2)"}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {loadingList ? (
          <DashboardSkeleton />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Kolom kiri: Antrean kasus */}
            <section aria-label="Daftar antrean kasus" className="space-y-3 lg:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex rounded-xl border border-line bg-surface p-1">
                  {(
                    [
                      ["aktif", "Aktif"],
                      ["selesai", "Selesai/Ditolak"],
                      ["semua", "Semua"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setTabAntrean(val)}
                      className={`min-h-[36px] rounded-lg px-3 text-xs font-medium transition-colors ${
                        tabAntrean === val
                          ? "bg-primary text-white"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Filter level kasus"
                  value={levelFilter}
                  onChange={(e) => setLevelFilter(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-line bg-surface px-3 text-xs font-medium text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Semua Level</option>
                  <option value="masuk">Masuk</option>
                  <option value="sinyal">Sinyal</option>
                  <option value="waspada">Waspada</option>
                  <option value="terkonfirmasi">Terkonfirmasi</option>
                  <option value="selesai">Selesai</option>
                  <option value="ditolak">Ditolak</option>
                </select>
              </div>

              {kasusList.length === 0 ? (
                <EmptyState
                  judul="Antrean kosong"
                  deskripsi="Tidak ada kasus yang cocok dengan filter tab dan level saat ini."
                />
              ) : (
                <div className="space-y-2.5">
                  {kasusList.map((k) => {
                    const terpilih = k.id === selectedId;
                    return (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => setSelectedId(k.id)}
                        className={`w-full rounded-2xl border p-4 text-left transition-all focus:outline-none focus:ring-2 focus:ring-primary ${
                          terpilih
                            ? "border-primary bg-primary-soft/40 shadow-card"
                            : "border-line bg-surface hover:border-primary/40"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <LevelBadge level={k.level} />
                          <span className="text-xs font-bold tabular-nums text-ink">
                            Skor {Number(k.skor_total).toFixed(2)}
                          </span>
                        </div>
                        <p className="mt-2.5 text-sm font-semibold text-ink">
                          {k.sppg?.nama ?? "Dapur SPPG"}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          Kec. {k.sppg?.kecamatan ?? "-"} · {k.jumlah_laporan} laporan (
                          {k.pelapor_independen} independen) · {formatUmurKasus(k.dibuka_at)}
                        </p>
                        {k.menunggu_admin && (
                          <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-warning-soft px-2.5 py-0.5 text-[11px] font-semibold text-warning">
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            Perlu tindakan admin
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Kolom kanan: Panel detail & aksi */}
            <section aria-label="Panel pemeriksaan kasus" className="lg:col-span-7">
              {errorDetail && (
                <ErrorBanner
                  pesan={errorDetail}
                  onRetry={selectedId ? () => muatDetail(selectedId) : undefined}
                />
              )}

              {loadingDetail ? (
                <div className="h-96 animate-pulse rounded-2xl border border-line bg-surface p-6" />
              ) : detail ? (
                <div className="space-y-5 rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
                  {/* Header kasus terpilih */}
                  <div className="border-b border-line pb-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <LevelBadge level={detail.kasus.level} />
                      <span className="text-xs font-semibold tabular-nums text-ink-muted">
                        Skor 24 jam: {Number(detail.kasus.skor_total ?? 0).toFixed(2)} ·{" "}
                        {detail.kasus.pelapor_independen} pelapor independen
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-lg font-bold text-ink">
                      {detail.kasus.sppg?.nama ?? "Dapur SPPG"}
                    </h2>
                    <p className="text-xs text-ink-muted">
                      {detail.kasus.sppg?.alamat ?? detail.kasus.kecamatan} · SLHS:{" "}
                      {detail.kasus.sppg?.slhs_status ?? "-"} · Skor Kepercayaan:{" "}
                      {detail.kasus.sppg?.skor_kepercayaan ?? "-"}
                    </p>
                  </div>

                  {aksiFeedback && (
                    <div
                      role="status"
                      className={`flex items-start gap-2 rounded-xl border p-3.5 text-sm ${
                        aksiFeedback.tipe === "sukses"
                          ? "border-primary/30 bg-primary-soft text-primary"
                          : aksiFeedback.tipe === "peringatan"
                          ? "border-warning/30 bg-warning-soft text-warning"
                          : "border-danger/30 bg-danger-soft text-danger"
                      }`}
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{aksiFeedback.pesan}</span>
                    </div>
                  )}

                  {/* Sub-tab detail */}
                  <div className="flex flex-wrap gap-2 border-b border-line pb-3">
                    {(
                      [
                        [
                          "laporan",
                          `Laporan & Moderasi (${detail.admin_detail?.laporan_masuk.length ?? 0})`,
                        ],
                        ["status", "Status, Konfirmasi & Lab"],
                        [
                          "hak_jawab",
                          `Hak Jawab & Timeline (${detail.tanggapan_sppg.length})`,
                        ],
                      ] as const
                    ).map(([idTab, label]) => (
                      <button
                        key={idTab}
                        type="button"
                        onClick={() => setSubTab(idTab)}
                        className={`min-h-[40px] rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                          subTab === idTab
                            ? "bg-primary text-white"
                            : "bg-canvas text-ink-muted hover:text-ink"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* SUB-TAB 1: Laporan & Moderasi Bukti */}
                  {subTab === "laporan" && (
                    <div className="space-y-4">
                      {(detail.admin_detail?.laporan_masuk ?? []).map((lap) => {
                        const identitas = hasilIdentitas[lap.id];
                        return (
                          <article
                            key={lap.id}
                            className="space-y-3 rounded-xl border border-line bg-canvas p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-md bg-surface px-2 py-0.5 font-mono text-xs font-bold text-ink">
                                  {lap.kode_lacak}
                                </span>
                                <span className="text-xs font-semibold capitalize text-ink">
                                  {lap.tingkat} · {lap.pelapor_terlindung.peran}
                                </span>
                                {lap.duplikat && (
                                  <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-semibold text-warning">
                                    Duplikat (skor 0)
                                  </span>
                                )}
                              </div>
                              <span className="text-xs font-bold tabular-nums text-primary">
                                Skor {Number(lap.skor).toFixed(2)}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 gap-2 text-xs text-ink-muted sm:grid-cols-2">
                              <p>
                                Sekolah: <strong className="text-ink">{lap.sekolah?.nama ?? "-"}</strong>
                              </p>
                              <p>
                                Kontak terlindung:{" "}
                                <strong className="font-mono text-ink">
                                  {lap.pelapor_terlindung.phone_mask}
                                </strong>
                              </p>
                              <p>
                                Kategori:{" "}
                                <strong className="text-ink">
                                  {lap.kategori.join(", ").replace(/_/g, " ")}
                                </strong>
                              </p>
                              <p>
                                Waktu makan: <strong className="text-ink">{formatTanggalWaktu(lap.waktu_makan)}</strong>
                              </p>
                            </div>

                            {lap.gejala.length > 0 && (
                              <p className="text-xs text-ink">
                                <strong>Gejala:</strong> {lap.gejala.join(", ")}
                                {lap.jumlah_terdampak ? ` (${lap.jumlah_terdampak} terdampak)` : ""}
                              </p>
                            )}

                            {lap.catatan && (
                              <p className="rounded-lg bg-surface p-2.5 text-xs text-ink">
                                {lap.catatan}
                              </p>
                            )}

                            {/* Buka identitas terbatas (khusus Admin, tercatat di audit log) */}
                            {isAdmin && (
                              <div className="pt-1">
                                {identitas ? (
                                  <div className="rounded-lg border border-warning/30 bg-warning-soft p-3 text-xs text-ink">
                                    <p className="font-semibold text-warning">
                                      Identitas Terbatas (Tercatat Audit Log):
                                    </p>
                                    <p className="mt-1">
                                      Nama: {identitas.nama_tampil ?? "-"} · Email:{" "}
                                      {identitas.email_terdaftar ?? "-"} · Mask:{" "}
                                      {identitas.phone_mask ?? "-"}
                                    </p>
                                  </div>
                                ) : bukaIdLaporan === lap.id ? (
                                  <form
                                    onSubmit={(e) => handleBukaIdentitas(e, lap.id)}
                                    className="space-y-2 rounded-lg border border-warning/30 bg-surface p-3"
                                  >
                                    <label
                                      htmlFor={`buka-id-${lap.id}`}
                                      className="block text-xs font-semibold text-ink"
                                    >
                                      Alasan darurat membuka identitas (min. 10 karakter, dicatat di
                                      audit log)
                                    </label>
                                    <input
                                      id={`buka-id-${lap.id}`}
                                      type="text"
                                      value={alasanBukaId}
                                      onChange={(e) => setAlasanBukaId(e.target.value)}
                                      placeholder="Contoh: Verifikasi lanjutan gejala berat dengan Puskesmas"
                                      className="min-h-[40px] w-full rounded-lg border border-line px-3 text-xs text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
                                      required
                                    />
                                    <div className="flex gap-2">
                                      <button
                                        type="submit"
                                        disabled={busyAksi === `buka-${lap.id}`}
                                        className="min-h-[36px] rounded-lg bg-warning px-3 text-xs font-semibold text-white"
                                      >
                                        Catat & Buka
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setBukaIdLaporan(null)}
                                        className="min-h-[36px] rounded-lg border border-line px-3 text-xs text-ink"
                                      >
                                        Batal
                                      </button>
                                    </div>
                                  </form>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setBukaIdLaporan(lap.id);
                                      setAlasanBukaId("");
                                    }}
                                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink-muted hover:text-ink"
                                  >
                                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Buka identitas darurat</span>
                                  </button>
                                )}
                              </div>
                            )}

                            {/* Daftar bukti laporan + moderasi */}
                            {lap.bukti.length > 0 && (
                              <div className="space-y-2 border-t border-line pt-3">
                                <p className="text-xs font-semibold text-ink">
                                  Lampiran Bukti ({lap.bukti.length})
                                </p>
                                {lap.bukti.map((b) => (
                                  <div
                                    key={b.id}
                                    className="space-y-2 rounded-lg border border-line bg-surface p-3 text-xs"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="font-semibold capitalize text-ink">
                                        {b.jenis === "foto"
                                          ? "Foto Makanan (EXIF dihapus saat disetujui)"
                                          : "Bukti Medis (tetap privat)"}
                                      </span>
                                      <span
                                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                          b.moderasi === "disetujui"
                                            ? "bg-primary-soft text-primary"
                                            : b.moderasi === "ditolak"
                                            ? "bg-danger-soft text-danger"
                                            : "bg-warning-soft text-warning"
                                        }`}
                                      >
                                        {b.moderasi}
                                      </span>
                                    </div>

                                    {b.signed_private_url && (
                                      <a
                                        href={b.signed_private_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-block font-medium text-primary hover:underline"
                                      >
                                        Pratinjau file privat (tautan 15 menit) ↗
                                      </a>
                                    )}

                                    {isAdmin && (
                                      <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
                                        <input
                                          type="text"
                                          value={catatanBukti[b.id] ?? ""}
                                          onChange={(e) =>
                                            setCatatanBukti((prev) => ({
                                              ...prev,
                                              [b.id]: e.target.value,
                                            }))
                                          }
                                          placeholder="Catatan moderasi (mis. tidak ada wajah)"
                                          aria-label="Catatan moderasi bukti"
                                          className="min-h-[40px] flex-1 rounded-lg border border-line px-2.5 text-xs text-ink"
                                        />
                                        <div className="flex gap-2">
                                          <button
                                            type="button"
                                            disabled={busyAksi === `bukti-${b.id}`}
                                            onClick={() => handleModerasiBukti(b.id, "disetujui")}
                                            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
                                          >
                                            <CheckCircle2 className="h-3.5 w-3.5" />
                                            <span>Setujui</span>
                                          </button>
                                          <button
                                            type="button"
                                            disabled={busyAksi === `bukti-${b.id}`}
                                            onClick={() => handleModerasiBukti(b.id, "ditolak")}
                                            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-danger px-3 text-xs font-semibold text-white disabled:opacity-50"
                                          >
                                            <XCircle className="h-3.5 w-3.5" />
                                            <span>Tolak</span>
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}

                  {/* SUB-TAB 2: Status, Konfirmasi & Lab Simulasi */}
                  {subTab === "status" && (
                    <div className="space-y-6">
                      {/* Konfirmasi pihak berwenang */}
                      <div className="space-y-2">
                        <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                          <span>
                            Konfirmasi Terverifikasi ({detail.admin_detail?.konfirmasi.length ?? 0})
                          </span>
                        </h3>
                        {(detail.admin_detail?.konfirmasi.length ?? 0) === 0 ? (
                          <p className="rounded-xl border border-dashed border-line p-3 text-xs text-ink-muted">
                            Belum ada konfirmasi dari sekolah, guru terverifikasi, atau Puskesmas.
                          </p>
                        ) : (
                          <ul className="space-y-2">
                            {detail.admin_detail?.konfirmasi.map((konf) => (
                              <li
                                key={konf.id}
                                className="rounded-xl border border-line bg-canvas p-3 text-xs"
                              >
                                <span className="font-semibold capitalize text-primary">
                                  {konf.peran}
                                </span>{" "}
                                · {formatTanggalWaktu(konf.created_at)}
                                {konf.catatan && <p className="mt-1 text-ink">{konf.catatan}</p>}
                              </li>
                            ))}
                          </ul>
                        )}

                        {isPuskesmas && (
                          <form
                            onSubmit={handleKirimKonfirmasi}
                            className="mt-2 space-y-2 rounded-xl border border-primary/20 bg-primary-soft/50 p-3.5"
                          >
                            <label
                              htmlFor="konfirmasi-puskesmas"
                              className="block text-xs font-semibold text-ink"
                            >
                              Kirim Konfirmasi Puskesmas / Sanitarian
                            </label>
                            <input
                              id="konfirmasi-puskesmas"
                              type="text"
                              value={catatanKonfirmasi}
                              onChange={(e) => setCatatanKonfirmasi(e.target.value)}
                              placeholder="Catatan pemeriksaan lapangan / konfirmasi gejala..."
                              className="min-h-[40px] w-full rounded-xl border border-line bg-surface px-3 text-xs text-ink"
                            />
                            <button
                              type="submit"
                              disabled={busyAksi === "konfirmasi"}
                              className="min-h-[44px] rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
                            >
                              {busyAksi === "konfirmasi"
                                ? "Mengirim..."
                                : "Konfirmasi Kasus (Puskesmas)"}
                            </button>
                          </form>
                        )}
                      </div>

                      {/* Form Ubah Status Kasus (khusus Admin) */}
                      {isAdmin && (
                        <form
                          onSubmit={handleUbahStatus}
                          className="space-y-3 rounded-xl border border-line bg-canvas p-4"
                        >
                          <h3 className="font-display text-sm font-bold text-ink">
                            Proses Perubahan Status Kasus
                          </h3>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label
                                htmlFor="target-level"
                                className="block text-xs font-medium text-ink"
                              >
                                Status Target
                              </label>
                              <select
                                id="target-level"
                                value={targetLevel}
                                onChange={(e) => setTargetLevel(e.target.value as LevelKasus)}
                                className="mt-1 min-h-[44px] w-full rounded-xl border border-line bg-surface px-3 text-xs font-medium text-ink"
                              >
                                <option value="sinyal">Sinyal</option>
                                <option value="waspada">Waspada (perlu konfirmasi)</option>
                                <option value="terkonfirmasi">
                                  Terkonfirmasi (perlu lab positif)
                                </option>
                                <option value="selesai">Selesai (Tindak lanjut)</option>
                                <option value="ditolak">Ditolak</option>
                              </select>
                            </div>

                            {targetLevel === "ditolak" && (
                              <div>
                                <label
                                  htmlFor="kategori-tolak"
                                  className="block text-xs font-medium text-ink"
                                >
                                  Kategori Penolakan (wajib)
                                </label>
                                <select
                                  id="kategori-tolak"
                                  value={kategoriPenolakan}
                                  onChange={(e) =>
                                    setKategoriPenolakan(
                                      e.target.value as "tidak_cukup_bukti" | "terindikasi_palsu"
                                    )
                                  }
                                  className="mt-1 min-h-[44px] w-full rounded-xl border border-line bg-surface px-3 text-xs font-medium text-ink"
                                >
                                  <option value="tidak_cukup_bukti">
                                    Tidak cukup bukti (reputasi pelapor tetap)
                                  </option>
                                  <option value="terindikasi_palsu">
                                    Terindikasi palsu (reputasi -0.25)
                                  </option>
                                </select>
                              </div>
                            )}

                            {targetLevel === "selesai" && (
                              <div>
                                <label
                                  htmlFor="hasil-akhir"
                                  className="block text-xs font-medium text-ink"
                                >
                                  Hasil Akhir Penanganan
                                </label>
                                <select
                                  id="hasil-akhir"
                                  value={hasilAkhir}
                                  onChange={(e) =>
                                    setHasilAkhir(
                                      e.target.value as
                                        | "perbaikan_selesai"
                                        | "terbukti"
                                        | "tidak_terbukti"
                                    )
                                  }
                                  className="mt-1 min-h-[44px] w-full rounded-xl border border-line bg-surface px-3 text-xs font-medium text-ink"
                                >
                                  <option value="perbaikan_selesai">Perbaikan selesai</option>
                                  <option value="terbukti">Terbukti</option>
                                  <option value="tidak_terbukti">
                                    Tidak terbukti (tidak kurangi skor trust)
                                  </option>
                                </select>
                              </div>
                            )}
                          </div>

                          {butuhDuaAdminUntukTarget && (
                            <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-soft p-3 text-xs text-warning">
                              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                              <span>
                                Aksi ini memerlukan <strong>persetujuan 2 admin berbeda</strong>.
                                Pengiriman Anda akan dicatat sebagai persetujuan 1/2 dan baru
                                dieksekusi setelah disetujui admin kedua.
                              </span>
                            </div>
                          )}

                          <div>
                            <label
                              htmlFor="alasan-status"
                              className="block text-xs font-medium text-ink"
                            >
                              Alasan perubahan status (wajib, min. 5 karakter, tercatat di audit
                              log)
                            </label>
                            <textarea
                              id="alasan-status"
                              rows={2}
                              value={alasanStatus}
                              onChange={(e) => setAlasanStatus(e.target.value)}
                              placeholder="Tuliskan alasan verifikasi, penolakan, atau ringkasan tindak lanjut..."
                              className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink"
                              required
                            />
                          </div>

                          {targetLevel === "selesai" && (
                            <div>
                              <label
                                htmlFor="ringkasan-tindak-lanjut"
                                className="block text-xs font-medium text-ink"
                              >
                                Ringkasan tindak lanjut untuk publik (opsional)
                              </label>
                              <input
                                id="ringkasan-tindak-lanjut"
                                type="text"
                                value={ringkasanTindakLanjut}
                                onChange={(e) => setRingkasanTindakLanjut(e.target.value)}
                                placeholder="Mis. Dapur telah melakukan sterilisasi dan perbaikan SOP"
                                className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-surface px-3 text-xs text-ink"
                              />
                            </div>
                          )}

                          <button
                            type="submit"
                            disabled={busyAksi === "ubah-status"}
                            className="min-h-[44px] rounded-xl bg-cta px-4 py-2 text-xs font-semibold text-ink hover:bg-cta-hover disabled:opacity-50"
                          >
                            {busyAksi === "ubah-status"
                              ? "Memproses..."
                              : butuhDuaAdminUntukTarget
                              ? "Ajukan Persetujuan (1/2 Admin)"
                              : "Simpan Perubahan Status"}
                          </button>
                        </form>
                      )}

                      {/* Form Input Hasil Lab Simulasi (Admin & Puskesmas) */}
                      <form
                        onSubmit={handleInputLab}
                        className="space-y-3 rounded-xl border border-line bg-canvas p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                            <FlaskConical className="h-4 w-4 text-danger" aria-hidden="true" />
                            <span>Input Hasil Laboratorium</span>
                          </h3>
                          <span className="rounded-full bg-warning-soft px-2.5 py-0.5 text-[11px] font-semibold text-warning">
                            Mode Data Simulasi
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-3">
                          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs font-medium text-ink">
                            <input
                              type="radio"
                              name="lab-hasil"
                              checked={labPositif === "negatif"}
                              onChange={() => setLabPositif("negatif")}
                            />
                            <span>Negatif (Selesai — Tidak Terbukti)</span>
                          </label>
                          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs font-medium text-ink">
                            <input
                              type="radio"
                              name="lab-hasil"
                              checked={labPositif === "positif"}
                              onChange={() => setLabPositif("positif")}
                            />
                            <span>Positif (Naik ke Terkonfirmasi)</span>
                          </label>
                        </div>

                        <div>
                          <label
                            htmlFor="ringkasan-lab"
                            className="block text-xs font-medium text-ink"
                          >
                            Ringkasan hasil pemeriksaan lab (min. 5 karakter)
                          </label>
                          <textarea
                            id="ringkasan-lab"
                            rows={2}
                            value={ringkasanLab}
                            onChange={(e) => setRingkasanLab(e.target.value)}
                            placeholder="Contoh: Uji sampel makanan negatif bakteri patogen / positif kontaminasi..."
                            className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink"
                            required
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={busyAksi === "input-lab"}
                          className="min-h-[44px] rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
                        >
                          {busyAksi === "input-lab"
                            ? "Menyimpan..."
                            : "Simpan Hasil Lab (Simulasi)"}
                        </button>
                      </form>
                    </div>
                  )}

                  {/* SUB-TAB 3: Hak Jawab SPPG, Hasil Lab & Timeline */}
                  {subTab === "hak_jawab" && (
                    <div className="space-y-5">
                      <div className="space-y-3">
                        <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                          <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
                          <span>Hak Jawab Dapur SPPG ({detail.tanggapan_sppg.length})</span>
                        </h3>

                        {detail.tanggapan_sppg.length === 0 ? (
                          <p className="text-xs text-ink-muted">Belum ada tanggapan dari SPPG.</p>
                        ) : (
                          detail.tanggapan_sppg.map((t) => (
                            <div
                              key={t.id}
                              className={`space-y-2 rounded-xl border p-3.5 text-xs ${
                                t.disembunyikan
                                  ? "border-danger/30 bg-danger-soft/40"
                                  : "border-line border-l-4 border-l-primary bg-canvas"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-ink">
                                  {t.disembunyikan
                                    ? `Disembunyikan (${t.alasan_sembunyi ?? "-"})`
                                    : "Tampil Publik"}
                                </span>
                                <span className="text-ink-muted">
                                  {formatTanggalWaktu(t.created_at)}
                                </span>
                              </div>
                              <p className="whitespace-pre-line text-sm text-ink">{t.isi}</p>

                              {isAdmin &&
                                (moderasiTanggapanId === t.id ? (
                                  <form
                                    onSubmit={(e) =>
                                      handleModerasiTanggapan(e, t.id, !t.disembunyikan)
                                    }
                                    className="space-y-2 rounded-lg border border-line bg-surface p-2.5"
                                  >
                                    <input
                                      type="text"
                                      value={alasanModerasiTanggapan}
                                      onChange={(e) => setAlasanModerasiTanggapan(e.target.value)}
                                      placeholder="Alasan menyembunyikan/menampilkan (min. 5 karakter)"
                                      className="min-h-[38px] w-full rounded-lg border border-line px-2.5 text-xs text-ink"
                                      required
                                    />
                                    <div className="flex gap-2">
                                      <button
                                        type="submit"
                                        disabled={busyAksi === `tanggapan-${t.id}`}
                                        className="min-h-[36px] rounded-lg bg-primary px-3 text-xs font-semibold text-white"
                                      >
                                        Simpan
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setModerasiTanggapanId(null)}
                                        className="min-h-[36px] rounded-lg border border-line px-3 text-xs text-ink"
                                      >
                                        Batal
                                      </button>
                                    </div>
                                  </form>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setModerasiTanggapanId(t.id);
                                      setAlasanModerasiTanggapan("");
                                    }}
                                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink"
                                  >
                                    {t.disembunyikan ? (
                                      <>
                                        <Eye className="h-3.5 w-3.5" />
                                        <span>Tampilkan Kembali</span>
                                      </>
                                    ) : (
                                      <>
                                        <EyeOff className="h-3.5 w-3.5" />
                                        <span>Sembunyikan (Melanggar)</span>
                                      </>
                                    )}
                                  </button>
                                ))}
                            </div>
                          ))
                        )}
                      </div>

                      {detail.hasil_lab.length > 0 && (
                        <div className="space-y-2 border-t border-line pt-4">
                          <h3 className="font-display text-sm font-bold text-ink">
                            Riwayat Hasil Lab
                          </h3>
                          {detail.hasil_lab.map((lab) => (
                            <div
                              key={lab.id}
                              className="rounded-xl border border-line bg-canvas p-3 text-xs"
                            >
                              <span
                                className={`font-bold ${
                                  lab.positif ? "text-danger" : "text-primary"
                                }`}
                              >
                                {lab.positif ? "Positif" : "Negatif"}
                              </span>{" "}
                              · {formatTanggalWaktu(lab.created_at)}
                              <p className="mt-1 text-ink">{lab.ringkasan}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="space-y-2 border-t border-line pt-4">
                        <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                          <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
                          <span>Timeline Status</span>
                        </h3>
                        <ol className="space-y-2 border-l-2 border-line pl-4">
                          {detail.timeline.map((log) => (
                            <li key={log.id} className="text-xs">
                              <p className="font-semibold text-ink">
                                {log.aksi.replace(/_/g, " ")}{" "}
                                {log.dari || log.ke
                                  ? `(${log.dari ?? "-"} → ${log.ke ?? "-"})`
                                  : ""}
                              </p>
                              {log.alasan && <p className="text-ink-muted">{log.alasan}</p>}
                              <p className="text-[11px] text-ink-muted">
                                {log.aktor_peran ? `${log.aktor_peran} · ` : ""}
                                {formatTanggalWaktu(log.created_at)}
                              </p>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <EmptyState
                  judul="Pilih kasus untuk diperiksa"
                  deskripsi="Klik salah satu kasus di daftar antrean untuk melihat detail laporan, moderasi bukti, atau mengubah status."
                />
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
