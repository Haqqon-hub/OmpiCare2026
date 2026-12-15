"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import imageCompression from "browser-image-compression";
import {
  Camera,
  CheckCircle2,
  FileText,
  LoaderCircle,
  Lock,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import type { Peran, TingkatLaporan } from "@/lib/supabase/types";
import {
  requestOtpSimulasiSchema,
  verifikasiOtpSimulasiSchema,
} from "@/lib/validations/auth";
import { cn } from "@/lib/cn";
import {
  Badge,
  Button,
  Input,
  SimulationLabel,
  Textarea,
} from "@/components/ui";
import { MAKS_CATATAN } from "./lapor-types";

const MAX_FOTO_BYTES = 300 * 1024;
const MAX_PDF_BYTES = 2 * 1024 * 1024;

export type StepBuktiErrors = Partial<
  Record<"foto" | "medis" | "catatan" | "otp" | "pdp" | "turnstile", string>
>;

type StepBuktiProps = {
  tingkat: TingkatLaporan;
  catatan: string;
  foto: File | null;
  buktiMedis: File | null;
  setujuPdp: boolean;
  peranLogin: Peran | null;
  labelIdentitas: string | null;
  sudahTerverifikasi: boolean;
  modeSimulasiLokal: boolean;
  turnstileSiteKey?: string;
  errors: StepBuktiErrors;
  onCatatan: (val: string) => void;
  onFoto: (file: File | null) => void;
  onBuktiMedis: (file: File | null) => void;
  onSetujuPdp: (val: boolean) => void;
  onOtpVerified: (info: { phoneMask: string; accessToken: string | null }) => void;
  onTurnstileToken: (token: string | null) => void;
  onClearError: (key: keyof StepBuktiErrors) => void;
};

function formatKb(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function maskPhoneClient(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "08••••••";
  return `${digits.slice(0, 2)}••••••${digits.slice(-2)}`;
}

async function compressImageFile(file: File): Promise<File> {
  const compressed = await imageCompression(file, {
    maxSizeMB: 0.28,
    maxWidthOrHeight: 1600,
    useWebWorker: false,
    fileType: "image/webp",
    preserveExif: false,
  });

  if (compressed.size <= MAX_FOTO_BYTES) {
    return compressed;
  }

  // Coba kompres ulang dengan kualitas lebih rendah jika masih di atas 300 KB
  const tighter = await imageCompression(compressed, {
    maxSizeMB: 0.24,
    maxWidthOrHeight: 1280,
    useWebWorker: false,
    fileType: "image/webp",
    initialQuality: 0.7,
    preserveExif: false,
  });

  if (tighter.size > MAX_FOTO_BYTES) {
    throw new Error("Ukuran foto setelah kompresi masih di atas 300 KB. Coba pilih foto lain.");
  }

  return tighter;
}

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        },
      ) => string;
      remove?: (id: string) => void;
    };
  }
}

export function StepBukti({
  tingkat,
  catatan,
  foto,
  buktiMedis,
  setujuPdp,
  peranLogin,
  labelIdentitas,
  sudahTerverifikasi,
  modeSimulasiLokal,
  turnstileSiteKey,
  errors,
  onCatatan,
  onFoto,
  onBuktiMedis,
  onSetujuPdp,
  onOtpVerified,
  onTurnstileToken,
  onClearError,
}: StepBuktiProps) {
  const fotoInputId = useId();
  const medisInputId = useId();
  const catatanId = useId();
  const phoneId = useId();
  const otpId = useId();
  const pdpId = useId();

  const [compressingFoto, setCompressingFoto] = useState(false);
  const [compressingMedis, setCompressingMedis] = useState(false);
  const [localFileError, setLocalFileError] = useState<{
    foto?: string;
    medis?: string;
  }>({});
  const [fotoPreviewUrl, setFotoPreviewUrl] = useState<string | null>(null);

  // State OTP langkah akhir (hanya dipakai bila pelapor belum login)
  const [nomorHp, setNomorHp] = useState("");
  const [kodeOtp, setKodeOtp] = useState("");
  const [simulasiOtp, setSimulasiOtp] = useState<string | null>(null);
  const [usingLocalOtp, setUsingLocalOtp] = useState(false);
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);

  const turnstileRef = useRef<HTMLDivElement>(null);

  // Kelola object URL untuk pratinjau foto
  useEffect(() => {
    if (!foto) {
      setFotoPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(foto);
    setFotoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [foto]);

  // Render widget Turnstile hanya bila NEXT_PUBLIC_TURNSTILE_SITE_KEY tersedia
  useEffect(() => {
    if (!turnstileSiteKey || !turnstileRef.current) return;

    let widgetId: string | undefined;
    let cancelled = false;

    function mountWidget() {
      if (cancelled || !turnstileRef.current || !window.turnstile) return;
      widgetId = window.turnstile.render(turnstileRef.current, {
        sitekey: turnstileSiteKey!,
        callback: (token) => {
          onTurnstileToken(token);
          onClearError("turnstile");
        },
        "expired-callback": () => onTurnstileToken(null),
        "error-callback": () => onTurnstileToken(null),
      });
    }

    if (window.turnstile) {
      mountWidget();
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src*="challenges.cloudflare.com/turnstile"]',
      );
      if (existingScript) {
        existingScript.addEventListener("load", mountWidget, { once: true });
      } else {
        const script = document.createElement("script");
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.addEventListener("load", mountWidget, { once: true });
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      if (widgetId && window.turnstile?.remove) {
        window.turnstile.remove(widgetId);
      }
    };
  }, [turnstileSiteKey, onTurnstileToken, onClearError]);

  async function handlePilihFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setLocalFileError((prev) => ({ ...prev, foto: undefined }));
    onClearError("foto");

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setLocalFileError((prev) => ({
        ...prev,
        foto: "Format foto harus JPG, PNG, atau WebP.",
      }));
      return;
    }

    setCompressingFoto(true);
    try {
      const result = await compressImageFile(file);
      onFoto(result);
    } catch (err) {
      setLocalFileError((prev) => ({
        ...prev,
        foto: err instanceof Error ? err.message : "Gagal memproses foto.",
      }));
    } finally {
      setCompressingFoto(false);
    }
  }

  async function handlePilihMedis(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setLocalFileError((prev) => ({ ...prev, medis: undefined }));
    onClearError("medis");

    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];
    if (!allowed.includes(file.type)) {
      setLocalFileError((prev) => ({
        ...prev,
        medis: "Format bukti medis harus JPG, PNG, WebP, atau PDF.",
      }));
      return;
    }

    if (file.type === "application/pdf") {
      if (file.size > MAX_PDF_BYTES) {
        setLocalFileError((prev) => ({
          ...prev,
          medis: "Ukuran PDF maksimal 2 MB.",
        }));
        return;
      }
      onBuktiMedis(file);
      return;
    }

    setCompressingMedis(true);
    try {
      const result = await compressImageFile(file);
      onBuktiMedis(result);
    } catch (err) {
      setLocalFileError((prev) => ({
        ...prev,
        medis: err instanceof Error ? err.message : "Gagal memproses file bukti medis.",
      }));
    } finally {
      setCompressingMedis(false);
    }
  }

  async function handleMintaOtp() {
    setOtpError(null);
    onClearError("otp");

    const parsed = requestOtpSimulasiSchema.safeParse({ nomor_hp: nomorHp });
    if (!parsed.success) {
      setOtpError(parsed.error.issues[0]?.message ?? "Nomor HP tidak valid.");
      return;
    }

    const fallbackLocalOtp = () => {
      const generated = String(Math.floor(100000 + Math.random() * 900000));
      setSimulasiOtp(generated);
      setUsingLocalOtp(true);
      setOtpRequested(true);
    };

    if (modeSimulasiLokal) {
      fallbackLocalOtp();
      return;
    }

    setOtpLoading(true);
    try {
      const res = await fetch("/api/auth/otp-simulasi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi: "minta", nomor_hp: parsed.data.nomor_hp }),
      });

      const json = (await res.json().catch(() => null)) as {
        kode_otp_simulasi?: string;
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        setOtpError(
          json?.error?.message ??
            "Layanan verifikasi OTP sedang tidak tersedia. Coba sesaat lagi."
        );
        return;
      }

      setSimulasiOtp(json?.kode_otp_simulasi ?? null);
      setUsingLocalOtp(false);
      setOtpRequested(true);
    } catch {
      setOtpError("Koneksi terputus saat meminta OTP. Coba lagi.");
    } finally {
      setOtpLoading(false);
    }
  }

  async function handleVerifikasiOtp() {
    setOtpError(null);
    onClearError("otp");

    const parsed = verifikasiOtpSimulasiSchema.safeParse({
      nomor_hp: nomorHp,
      kode_otp: kodeOtp,
    });
    if (!parsed.success) {
      setOtpError(parsed.error.issues[0]?.message ?? "Kode OTP harus 6 angka.");
      return;
    }

    if (modeSimulasiLokal || usingLocalOtp) {
      if (!simulasiOtp || parsed.data.kode_otp !== simulasiOtp) {
        setOtpError("Kode OTP tidak sesuai dengan kode simulasi.");
        return;
      }
      onOtpVerified({
        phoneMask: maskPhoneClient(parsed.data.nomor_hp),
        accessToken: null,
      });
      return;
    }

    setOtpLoading(true);
    try {
      const res = await fetch("/api/auth/otp-simulasi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aksi: "verifikasi",
          nomor_hp: parsed.data.nomor_hp,
          kode_otp: parsed.data.kode_otp,
        }),
      });

      const json = (await res.json()) as {
        user?: { phone_mask?: string };
        access_token?: string | null;
        error?: { message?: string };
      };

      if (!res.ok) {
        setOtpError(json.error?.message ?? "Kode OTP tidak valid.");
        return;
      }

      onOtpVerified({
        phoneMask: json.user?.phone_mask ?? maskPhoneClient(parsed.data.nomor_hp),
        accessToken: json.access_token ?? null,
      });
    } catch {
      setOtpError("Koneksi terputus saat memverifikasi OTP. Coba lagi.");
    } finally {
      setOtpLoading(false);
    }
  }

  const fotoErr = localFileError.foto ?? errors.foto;
  const medisErr = localFileError.medis ?? errors.medis;
  const otpErr = otpError ?? errors.otp;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-h2 font-bold">Bukti &amp; kirim laporan</h2>
        <p className="text-label text-ink-muted">
          Lampirkan foto atau catatan bila ada. Foto bersifat opsional dan dimoderasi sebelum
          tampil ke publik.
        </p>
      </div>

      {/* 1. Foto makanan / ompreng (opsional) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={fotoInputId} className="text-label font-medium text-ink">
            Foto makanan / ompreng <span className="text-ink-muted">(opsional)</span>
          </label>
          <span className="text-caption font-medium text-warning">Jangan foto wajah anak.</span>
        </div>

        <input
          id={fotoInputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handlePilihFoto}
          className="sr-only"
        />

        {foto ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas p-3">
            <div className="flex min-w-0 items-center gap-3">
              {fotoPreviewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={fotoPreviewUrl}
                  alt="Pratinjau foto makanan yang dipilih"
                  className="size-16 shrink-0 rounded-lg border border-line object-cover"
                />
              ) : (
                <span className="grid size-16 shrink-0 place-items-center rounded-lg bg-surface text-ink-muted">
                  <Camera className="size-5" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-label font-medium text-ink">{foto.name}</p>
                <p className="text-caption text-primary">
                  Terkompres · {formatKb(foto.size)} (≤ 300 KB)
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              aria-label="Hapus foto makanan"
              onClick={() => {
                onFoto(null);
                setLocalFileError((p) => ({ ...p, foto: undefined }));
              }}
              className="shrink-0 text-danger hover:bg-danger-soft"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Hapus foto
            </Button>
          </div>
        ) : (
          <label
            htmlFor={fotoInputId}
            className={cn(
              "flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed bg-canvas px-4 py-5 text-center transition-colors",
              "hover:border-primary/50 hover:bg-primary-soft/30",
              fotoErr ? "border-danger" : "border-line",
            )}
          >
            {compressingFoto ? (
              <span className="inline-flex items-center gap-2 text-label font-medium text-primary">
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                Mengompres foto…
              </span>
            ) : (
              <>
                <span className="inline-flex items-center gap-2 text-label font-medium text-ink">
                  <Camera className="size-4 text-primary" aria-hidden="true" />
                  Pilih foto makanan / ompreng
                </span>
                <span className="text-caption text-ink-muted">
                  Otomatis dikompres ≤ 300 KB dan tidak langsung tampil ke publik sebelum dimoderasi.
                </span>
              </>
            )}
          </label>
        )}

        {fotoErr && (
          <p role="alert" className="text-caption font-medium text-danger">
            {fotoErr}
          </p>
        )}
      </div>

      {/* 2. Bukti medis (opsional, bukan untuk apresiasi) */}
      {tingkat !== "apresiasi" && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor={medisInputId} className="text-label font-medium text-ink">
              Bukti medis <span className="text-ink-muted">(opsional)</span>
            </label>
            <Badge tone="primary">Menambah bobot laporan</Badge>
          </div>

          <input
            id={medisInputId}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={handlePilihMedis}
            className="sr-only"
          />

          {buktiMedis ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas p-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                  <FileText className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-label font-medium text-ink">{buktiMedis.name}</p>
                  <p className="text-caption text-ink-muted">{formatKb(buktiMedis.size)}</p>
                </div>
              </div>
              <Button
                variant="ghost"
                aria-label="Hapus bukti medis"
                onClick={() => {
                  onBuktiMedis(null);
                  setLocalFileError((p) => ({ ...p, medis: undefined }));
                }}
                className="shrink-0 text-danger hover:bg-danger-soft"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Hapus
              </Button>
            </div>
          ) : (
            <label
              htmlFor={medisInputId}
              className={cn(
                "flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed bg-canvas px-4 py-3 transition-colors",
                "hover:border-primary/50 hover:bg-primary-soft/30",
                medisErr ? "border-danger" : "border-line",
              )}
            >
              {compressingMedis ? (
                <span className="inline-flex items-center gap-2 text-label font-medium text-primary">
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  Memproses file medis…
                </span>
              ) : (
                <>
                  <span className="inline-flex items-center gap-2 text-label font-medium text-ink">
                    <FileText className="size-4 text-primary" aria-hidden="true" />
                    Unggah foto surat berobat / catatan UKS
                  </span>
                  <span className="text-caption text-ink-muted">JPG/PNG/PDF</span>
                </>
              )}
            </label>
          )}

          {medisErr && (
            <p role="alert" className="text-caption font-medium text-danger">
              {medisErr}
            </p>
          )}
        </div>
      )}

      {/* 3. Catatan singkat (maks 500 karakter) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={catatanId} className="text-label font-medium text-ink">
            Catatan singkat <span className="text-ink-muted">(opsional)</span>
          </label>
          <span className="text-caption tabular-nums text-ink-muted">
            {catatan.length} / {MAKS_CATATAN}
          </span>
        </div>
        <Textarea
          id={catatanId}
          rows={3}
          maxLength={MAKS_CATATAN}
          invalid={Boolean(errors.catatan)}
          value={catatan}
          onChange={(e) => {
            onCatatan(e.target.value);
            onClearError("catatan");
          }}
          placeholder={
            tingkat === "apresiasi"
              ? "Contoh: Sayur hangat, porsi pas, anak-anak suka."
              : "Ceritakan singkat kondisi makanan atau gejala yang dialami."
          }
        />
        <p className="text-caption text-ink-muted">
          Jangan tulis nama lengkap anak, nomor HP, atau NIK di catatan.
        </p>
        {errors.catatan && (
          <p role="alert" className="text-caption font-medium text-danger">
            {errors.catatan}
          </p>
        )}
      </div>

      {/* 4. Info anonimitas (bukan toggle, selalu aktif) */}
      <div className="flex items-start gap-3 rounded-xl border border-line bg-canvas p-3.5 text-label text-ink">
        <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <p>Identitasmu tidak ditampilkan ke publik maupun pihak dapur.</p>
      </div>

      {/* 5. Verifikasi nomor HP (OTP) di langkah akhir bila belum login */}
      {peranLogin === "sppg" ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning-soft p-4 text-label text-warning"
        >
          <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">Akun pengelola SPPG tidak dapat mengirim laporan.</p>
            <p>
              Silakan keluar atau masuk dengan akun orang tua/sekolah di{" "}
              <Link href="/masuk" className="font-semibold underline">
                halaman Masuk
              </Link>
              .
            </p>
          </div>
        </div>
      ) : sudahTerverifikasi ? (
        <div className="flex items-center gap-3 rounded-xl border border-primary/30 bg-primary-soft p-3.5 text-label text-primary">
          <ShieldCheck className="size-5 shrink-0" aria-hidden="true" />
          <p>
            Terverifikasi sebagai{" "}
            <span className="font-semibold">{labelIdentitas ?? "Pelapor terverifikasi"}</span>.
          </p>
        </div>
      ) : (
        <div className="space-y-4 rounded-2xl border border-line bg-canvas p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading text-h3 font-semibold text-ink">
              Verifikasi nomor HP
            </h3>
            <SimulationLabel>Data simulasi OmpiCare</SimulationLabel>
          </div>
          <p className="text-caption text-ink-muted">
            Cukup sekali di langkah akhir agar laporan tahan manipulasi. Nomor HP di-hash dan
            tidak pernah ditampilkan ke publik maupun dapur.
          </p>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex-1">
              <label htmlFor={phoneId} className="sr-only">
                Nomor HP
              </label>
              <Input
                id={phoneId}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={nomorHp}
                invalid={Boolean(otpErr) && !otpRequested}
                onChange={(e) => {
                  setNomorHp(e.target.value);
                  setOtpError(null);
                  onClearError("otp");
                }}
                placeholder="081234567890"
              />
            </div>
            <Button
              variant="secondary"
              onClick={handleMintaOtp}
              loading={otpLoading && !otpRequested}
              className="shrink-0"
            >
              {otpRequested ? "Kirim ulang OTP" : "Minta kode OTP"}
            </Button>
          </div>

          {otpRequested && (
            <div className="space-y-3 border-t border-line pt-3">
              {simulasiOtp && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-signal bg-surface px-3.5 py-2.5 text-caption text-signal-text">
                  <span>
                    Mode simulasi demo — Kode OTP:{" "}
                    <strong className="font-mono text-label text-ink tabular-nums">
                      {simulasiOtp}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setKodeOtp(simulasiOtp);
                      setOtpError(null);
                      onClearError("otp");
                    }}
                    className="inline-flex min-h-11 items-center rounded-lg px-3 font-semibold text-primary hover:bg-primary-soft"
                  >
                    Isi otomatis
                  </button>
                </div>
              )}

              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="flex-1">
                  <label htmlFor={otpId} className="sr-only">
                    Kode OTP 6 angka
                  </label>
                  <Input
                    id={otpId}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="one-time-code"
                    value={kodeOtp}
                    invalid={Boolean(otpErr)}
                    onChange={(e) => {
                      setKodeOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                      setOtpError(null);
                      onClearError("otp");
                    }}
                    placeholder="Masukkan 6 angka OTP"
                    className="tracking-widest tabular-nums"
                  />
                </div>
                <Button
                  variant="primary"
                  onClick={handleVerifikasiOtp}
                  loading={otpLoading && otpRequested}
                  className="shrink-0"
                >
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  Verifikasi OTP
                </Button>
              </div>
            </div>
          )}

          {otpErr && (
            <p role="alert" className="text-caption font-medium text-danger">
              {otpErr}
            </p>
          )}
        </div>
      )}

      {/* 6. Cloudflare Turnstile (hanya tampil bila NEXT_PUBLIC_TURNSTILE_SITE_KEY diisi) */}
      {turnstileSiteKey && (
        <div className="space-y-1.5">
          <div ref={turnstileRef} />
          {errors.turnstile && (
            <p role="alert" className="text-caption font-medium text-danger">
              {errors.turnstile}
            </p>
          )}
        </div>
      )}

      {/* 7. Checkbox persetujuan UU PDP */}
      <div className="space-y-1.5">
        <label
          htmlFor={pdpId}
          className={cn(
            "flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors",
            errors.pdp ? "border-danger bg-danger-soft/40" : "border-line bg-surface",
          )}
        >
          <input
            id={pdpId}
            type="checkbox"
            checked={setujuPdp}
            onChange={(e) => {
              onSetujuPdp(e.target.checked);
              onClearError("pdp");
            }}
            className="mt-0.5 size-5 shrink-0 rounded border-line accent-primary"
          />
          <span className="text-label text-ink">
            Saya menyetujui pemrosesan data laporan sesuai{" "}
            <Link
              href="/privasi"
              target="_blank"
              className="font-medium text-primary underline hover:text-primary-hover"
            >
              Kebijakan Privasi (UU PDP)
            </Link>
            .
          </span>
        </label>
        {errors.pdp && (
          <p role="alert" className="text-caption font-medium text-danger">
            {errors.pdp}
          </p>
        )}
      </div>
    </div>
  );
}
