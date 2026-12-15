"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, RefreshCw, Send, WifiOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { kirimLaporanSchema } from "@/lib/validations/laporan";
import { Button, Card } from "@/components/ui";
import {
  hitungWaktuMakan,
  jamSekarang,
  tentukanTingkat,
  type LaporFormState,
  type PelaporSessionInfo,
  type SekolahLapor,
} from "./lapor-types";
import { StepBukti, type StepBuktiErrors } from "./step-bukti";
import { StepIndicator } from "./step-indicator";
import { StepKejadian, type StepKejadianErrors } from "./step-kejadian";
import { StepSekolah } from "./step-sekolah";

type LaporWizardProps = {
  daftarSekolah: SekolahLapor[];
  initialSekolahId?: string;
  initialTingkat?: string;
  initialSession: PelaporSessionInfo | null;
  modeSimulasiLokal: boolean;
  turnstileSiteKey?: string;
};

type EkstensiUpload = "jpg" | "jpeg" | "png" | "webp" | "pdf";

function mimeToExt(mime: string): EkstensiUpload {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "application/pdf") return "pdf";
  return "jpg";
}

function getOrCreateDeviceToken(): string | null {
  try {
    const key = "ompicare_device_token";
    let token = window.localStorage.getItem(key);
    if (!token) {
      token =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(key, token);
    }
    return token;
  } catch {
    return null;
  }
}

function buatKodeSimulasi(): string {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const num = String(Math.floor(1000 + Math.random() * 9000));
  return `CD-${yy}${mm}-${num}`;
}

export function LaporWizard({
  daftarSekolah,
  initialSekolahId,
  initialTingkat,
  initialSession,
  modeSimulasiLokal,
  turnstileSiteKey,
}: LaporWizardProps) {
  const router = useRouter();

  const initialMatch =
    daftarSekolah.find((s) => s.id === initialSekolahId) ??
    daftarSekolah.find((s) => s.id === initialSession?.sekolah_id) ??
    null;

  const startAtStep2 = Boolean(
    initialSekolahId && initialMatch && initialMatch.punya_sppg,
  );

  const [step, setStep] = useState<number>(startAtStep2 ? 2 : 1);
  const [form, setForm] = useState<LaporFormState>(() => ({
    sekolah: initialMatch,
    lokasi: null,
    kategori: initialTingkat === "apresiasi" ? ["menu_enak"] : [],
    gejala: [],
    jumlahTerdampak: 1,
    hariMakan: "hari_ini",
    jamMakan: jamSekarang(),
    catatan: "",
    foto: null,
    buktiMedis: null,
    setujuPdp: false,
  }));

  // Status verifikasi pelapor (dari session SSR atau OTP langkah 3)
  const [sessionInfo, setSessionInfo] = useState<PelaporSessionInfo | null>(initialSession);
  const [otpAccessToken, setOtpAccessToken] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

  // Error per langkah & error jaringan
  const [errSekolah, setErrSekolah] = useState<string | undefined>();
  const [errKejadian, setErrKejadian] = useState<StepKejadianErrors>({});
  const [errBukti, setErrBukti] = useState<StepBuktiErrors>({});
  const [submitError, setSubmitError] = useState<{
    isOffline: boolean;
    message: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Cache path file yang sudah berhasil diunggah agar retry saat offline tidak upload ulang
  const uploadedCacheRef = useRef<Map<File, string>>(new Map());

  const clearBuktiError = useCallback((key: keyof StepBuktiErrors) => {
    setErrBukti((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  }, []);

  const handleOtpVerified = useCallback(
    ({ phoneMask, accessToken }: { phoneMask: string; accessToken: string | null }) => {
      setSessionInfo({
        peran: "publik",
        label_identitas: phoneMask,
        sekolah_id: null,
      });
      setOtpAccessToken(accessToken);
      setErrBukti((prev) => ({ ...prev, otp: undefined }));
    },
    [],
  );

  function goToStep2() {
    if (!form.sekolah) {
      setErrSekolah("Pilih sekolah terlebih dahulu.");
      return;
    }
    if (!form.sekolah.punya_sppg) {
      setErrSekolah("Sekolah ini belum terhubung dengan dapur SPPG di sistem.");
      return;
    }
    setErrSekolah(undefined);
    setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goToStep3() {
    const nextErrors: StepKejadianErrors = {};
    const tingkat = tentukanTingkat(form.kategori);

    if (!tingkat || form.kategori.length === 0) {
      nextErrors.kategori = "Pilih minimal satu kategori kejadian.";
    }
    if (form.kategori.includes("gejala") && form.gejala.length === 0) {
      nextErrors.gejala = "Pilih minimal satu gejala yang dialami.";
    }
    if (tingkat && tingkat !== "apresiasi") {
      const waktu = hitungWaktuMakan(form.hariMakan, form.jamMakan);
      const nowMs = Date.now();
      if (!waktu) {
        nextErrors.waktu = "Masukkan perkiraan jam makan yang valid.";
      } else if (waktu.getTime() <= nowMs - 48 * 3600_000) {
        nextErrors.waktu = "Waktu kejadian maksimal 48 jam sebelum laporan dikirim.";
      } else if (waktu.getTime() > nowMs + 15 * 60_000) {
        nextErrors.waktu = "Waktu makan tidak boleh di masa depan.";
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrKejadian(nextErrors);
      return;
    }

    setErrKejadian({});
    setStep(3);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function uploadSingleFile(
    file: File,
    jenis: "foto" | "medis",
    headers: Record<string, string>,
  ): Promise<{ jenis: "foto" | "medis"; path_private: string }> {
    const cached = uploadedCacheRef.current.get(file);
    if (cached) {
      return { jenis, path_private: cached };
    }

    const res = await fetch("/api/upload", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        bucket: "bukti-private",
        jenis,
        mime_type: file.type || "image/webp",
        ukuran_bytes: file.size,
        ekstensi: mimeToExt(file.type || "image/webp"),
      }),
    });

    const json = (await res.json()) as {
      path?: string;
      token?: string;
      error?: { message?: string };
    };

    if (!res.ok || !json.path || !json.token) {
      throw new Error(json.error?.message ?? "Gagal menyiapkan tautan unggah bukti.");
    }

    const supabase = createClient();
    const { error: uploadErr } = await supabase.storage
      .from("bukti-private")
      .uploadToSignedUrl(json.path, json.token, file);

    if (uploadErr) {
      throw new Error("Gagal mengunggah file bukti. Periksa koneksi lalu coba lagi.");
    }

    uploadedCacheRef.current.set(file, json.path);
    return { jenis, path_private: json.path };
  }

  async function handleSubmit() {
    setSubmitError(null);
    const nextErrors: StepBuktiErrors = {};
    const tingkat = tentukanTingkat(form.kategori);

    if (!form.sekolah || !tingkat) {
      setStep(1);
      return;
    }
    if (sessionInfo?.peran === "sppg") {
      nextErrors.otp = "Akun pengelola SPPG tidak dapat mengirim laporan.";
    } else if (!sessionInfo) {
      nextErrors.otp = "Verifikasi nomor HP terlebih dahulu sebelum mengirim laporan.";
    }
    if (!form.setujuPdp) {
      nextErrors.pdp =
        "Kamu wajib menyetujui pemrosesan data sesuai Kebijakan Privasi (UU PDP).";
    }
    if (turnstileSiteKey && !turnstileToken) {
      nextErrors.turnstile = "Selesaikan verifikasi keamanan terlebih dahulu.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrBukti(nextErrors);
      return;
    }

    const waktuMakan =
      tingkat === "apresiasi"
        ? new Date().toISOString()
        : (hitungWaktuMakan(form.hariMakan, form.jamMakan) ?? new Date()).toISOString();

    const adaGejala = form.kategori.includes("gejala");
    const catatanTrim = form.catatan.trim();
    const deviceHash = getOrCreateDeviceToken();

    // Mode simulasi lokal saat .env.local belum dikonfigurasi
    if (modeSimulasiLokal) {
      const todayFolder = new Date().toISOString().slice(0, 10);
      const simUserId = "00000000-0000-4000-8000-000000000000";
      const simFileId = (suffix: string) =>
        `11111111-1111-4111-8111-11111111110${suffix}`;
      const buktiSimulasi: Array<{ jenis: "foto" | "medis"; path_private: string }> = [];
      if (form.foto) {
        buktiSimulasi.push({
          jenis: "foto",
          path_private: `${simUserId}/${todayFolder}/foto-${simFileId("1")}.${mimeToExt(form.foto.type || "image/webp")}`,
        });
      }
      if (form.buktiMedis && tingkat !== "apresiasi") {
        buktiSimulasi.push({
          jenis: "medis",
          path_private: `${simUserId}/${todayFolder}/medis-${simFileId("2")}.${mimeToExt(form.buktiMedis.type || "image/webp")}`,
        });
      }

      const validasi = kirimLaporanSchema.safeParse({
        sekolah_id: form.sekolah.id,
        tingkat,
        kategori: form.kategori,
        gejala: adaGejala ? form.gejala : [],
        jumlah_terdampak: adaGejala ? form.jumlahTerdampak : null,
        waktu_makan: waktuMakan,
        catatan: catatanTrim || null,
        bukti: buktiSimulasi,
        lat_pelapor: form.lokasi?.lat ?? null,
        lng_pelapor: form.lokasi?.lng ?? null,
        device_hash: deviceHash,
        turnstile_token: null,
        persetujuan_pdp: true,
      });

      if (!validasi.success) {
        setSubmitError({
          isOffline: false,
          message: validasi.error.issues[0]?.message ?? "Periksa kembali isian formulir.",
        });
        return;
      }

      const kode = buatKodeSimulasi();
      router.push(
        `/lapor/sukses?kode=${encodeURIComponent(kode)}&tingkat=${encodeURIComponent(tingkat)}&simulasi=1`,
      );
      return;
    }

    // Mode backend live
    setSubmitting(true);
    try {
      const authHeaders: Record<string, string> = {};
      if (otpAccessToken) {
        authHeaders.Authorization = `Bearer ${otpAccessToken}`;
      }

      const buktiUploaded: Array<{ jenis: "foto" | "medis"; path_private: string }> = [];
      if (form.foto) {
        buktiUploaded.push(await uploadSingleFile(form.foto, "foto", authHeaders));
      }
      if (form.buktiMedis && tingkat !== "apresiasi") {
        buktiUploaded.push(await uploadSingleFile(form.buktiMedis, "medis", authHeaders));
      }

      const payload = {
        sekolah_id: form.sekolah.id,
        tingkat,
        kategori: form.kategori,
        gejala: adaGejala ? form.gejala : [],
        jumlah_terdampak: adaGejala ? form.jumlahTerdampak : null,
        waktu_makan: waktuMakan,
        catatan: catatanTrim || null,
        bukti: buktiUploaded,
        lat_pelapor: form.lokasi?.lat ?? null,
        lng_pelapor: form.lokasi?.lng ?? null,
        device_hash: deviceHash,
        turnstile_token: turnstileToken,
        persetujuan_pdp: true as const,
      };

      const validasi = kirimLaporanSchema.safeParse(payload);
      if (!validasi.success) {
        setSubmitError({
          isOffline: false,
          message: validasi.error.issues[0]?.message ?? "Periksa kembali isian formulir.",
        });
        return;
      }

      const res = await fetch("/api/laporan", {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify(validasi.data),
      });

      const json = (await res.json()) as {
        kode_lacak?: string;
        error?: { message?: string };
      };

      if (!res.ok || !json.kode_lacak) {
        setSubmitError({
          isOffline: false,
          message: json.error?.message ?? "Laporan belum dapat dikirim. Silakan coba lagi.",
        });
        return;
      }

      router.push(
        `/lapor/sukses?kode=${encodeURIComponent(json.kode_lacak)}&tingkat=${encodeURIComponent(tingkat)}`,
      );
    } catch (err) {
      const isNetworkFailure = err instanceof TypeError || !navigator.onLine;
      setSubmitError({
        isOffline: isNetworkFailure,
        message: isNetworkFailure
          ? "Koneksi terputus, laporanmu belum terkirim."
          : err instanceof Error
            ? err.message
            : "Terjadi kendala saat mengirim laporan.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const tingkatSaatIni = tentukanTingkat(form.kategori) ?? "kualitas";

  return (
    <Card className="space-y-6">
      <StepIndicator current={step} />

      <div className="border-t border-line pt-6">
        {step === 1 && (
          <StepSekolah
            daftarSekolah={daftarSekolah}
            sekolah={form.sekolah}
            lokasi={form.lokasi}
            error={errSekolah}
            onPilih={(sekolah) => {
              setForm((prev) => ({ ...prev, sekolah }));
              setErrSekolah(undefined);
            }}
            onLokasi={(lokasi) => setForm((prev) => ({ ...prev, lokasi }))}
          />
        )}

        {step === 2 && (
          <StepKejadian
            kategori={form.kategori}
            gejala={form.gejala}
            jumlahTerdampak={form.jumlahTerdampak}
            hariMakan={form.hariMakan}
            jamMakan={form.jamMakan}
            errors={errKejadian}
            onKategori={(kategori) => {
              setForm((prev) => ({ ...prev, kategori }));
              setErrKejadian((prev) => ({ ...prev, kategori: undefined }));
            }}
            onGejala={(gejala) => {
              setForm((prev) => ({ ...prev, gejala }));
              setErrKejadian((prev) => ({ ...prev, gejala: undefined }));
            }}
            onJumlahTerdampak={(jumlahTerdampak) =>
              setForm((prev) => ({ ...prev, jumlahTerdampak }))
            }
            onHariMakan={(hariMakan) => {
              setForm((prev) => ({ ...prev, hariMakan }));
              setErrKejadian((prev) => ({ ...prev, waktu: undefined }));
            }}
            onJamMakan={(jamMakan) => {
              setForm((prev) => ({ ...prev, jamMakan }));
              setErrKejadian((prev) => ({ ...prev, waktu: undefined }));
            }}
          />
        )}

        {step === 3 && (
          <StepBukti
            tingkat={tingkatSaatIni}
            catatan={form.catatan}
            foto={form.foto}
            buktiMedis={form.buktiMedis}
            setujuPdp={form.setujuPdp}
            peranLogin={sessionInfo?.peran ?? null}
            labelIdentitas={sessionInfo?.label_identitas ?? null}
            sudahTerverifikasi={Boolean(sessionInfo)}
            modeSimulasiLokal={modeSimulasiLokal}
            turnstileSiteKey={turnstileSiteKey}
            errors={errBukti}
            onCatatan={(catatan) => setForm((prev) => ({ ...prev, catatan }))}
            onFoto={(foto) => setForm((prev) => ({ ...prev, foto }))}
            onBuktiMedis={(buktiMedis) => setForm((prev) => ({ ...prev, buktiMedis }))}
            onSetujuPdp={(setujuPdp) => setForm((prev) => ({ ...prev, setujuPdp }))}
            onOtpVerified={handleOtpVerified}
            onTurnstileToken={setTurnstileToken}
            onClearError={clearBuktiError}
          />
        )}
      </div>

      {/* Banner error / offline dengan tombol Coba lagi (DESIGN.md §4.12) */}
      {submitError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-danger/30 bg-danger-soft p-4 text-label text-danger sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            {submitError.isOffline && (
              <WifiOff className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            )}
            <div>
              <p className="font-semibold">{submitError.message}</p>
              <p className="text-caption text-danger/90">
                Isian formulirmu tetap tersimpan di halaman ini.
              </p>
            </div>
          </div>
          <Button
            variant="danger"
            onClick={handleSubmit}
            loading={submitting}
            className="shrink-0"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Coba lagi
          </Button>
        </div>
      )}

      {/* Navigasi antar-langkah */}
      <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
        {step > 1 ? (
          <Button
            variant="secondary"
            disabled={submitting}
            onClick={() => {
              setSubmitError(null);
              setStep((s) => Math.max(1, s - 1));
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Kembali
          </Button>
        ) : (
          <span className="hidden sm:block" />
        )}

        {step === 1 && (
          <Button
            variant="primary"
            size="lg"
            onClick={goToStep2}
            className="w-full sm:w-auto"
          >
            Lanjut ke kejadian
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        )}

        {step === 2 && (
          <Button
            variant="primary"
            size="lg"
            onClick={goToStep3}
            className="w-full sm:w-auto"
          >
            Lanjut ke pengiriman
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        )}

        {step === 3 && (
          <Button
            variant="cta"
            size="lg"
            loading={submitting}
            disabled={sessionInfo?.peran === "sppg"}
            onClick={handleSubmit}
            className="w-full sm:w-auto"
          >
            {!submitting && <Send className="size-4" aria-hidden="true" />}
            Kirim Laporan
          </Button>
        )}
      </div>
    </Card>
  );
}
