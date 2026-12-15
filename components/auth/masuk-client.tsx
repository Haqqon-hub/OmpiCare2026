"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Ticket,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardTitle,
  Field,
  Input,
  SimulationLabel,
  buttonVariants,
} from "@/components/ui";
import {
  AUTH_CHANGED_EVENT,
  CONTOH_UNDANGAN_SIMULASI,
  DEMO_ACCOUNTS,
  getDefaultRedirectByPeran,
  type AuthSessionSummary,
} from "@/lib/auth-types";
import { cn } from "@/lib/cn";
import { PERAN_LABEL } from "@/lib/format";
import type { Peran } from "@/lib/supabase/types";
import {
  loginEmailSchema,
  requestOtpSimulasiSchema,
  verifikasiOtpSimulasiSchema,
} from "@/lib/validations/auth";

type MasukClientProps = {
  initialSession: AuthSessionSummary | null;
  nextPath: string | null;
  modeSimulasiLokal: boolean;
};

type LoginTab = "email" | "otp";

function maskPhoneLocal(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.length < 6) return "08**-****-***";
  const normalized = digits.startsWith("62")
    ? `0${digits.slice(2)}`
    : digits;
  const prefix = normalized.slice(0, 4);
  const suffix = normalized.slice(-3);
  return `${prefix}-****-*${suffix}`;
}

function generateLocalSimOtp(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  let seed = 417293;
  for (let i = 0; i < digits.length; i += 1) {
    seed = (seed * 31 + digits.charCodeAt(i)) % 900000;
  }
  return String(100000 + seed);
}

export function MasukClient({
  initialSession,
  nextPath,
  modeSimulasiLokal,
}: MasukClientProps) {
  const router = useRouter();
  const [session, setSession] = useState<AuthSessionSummary | null>(
    initialSession,
  );
  const [sesiLokalAktif, setSesiLokalAktif] = useState(false);
  const [activeTab, setActiveTab] = useState<LoginTab>("email");

  // State tab Login Email
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  // State tab OTP Simulasi
  const [nomorHp, setNomorHp] = useState("");
  const [hpError, setHpError] = useState<string | undefined>();
  const [kodeOtp, setKodeOtp] = useState("");
  const [otpError, setOtpError] = useState<string | undefined>();
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpSimCode, setOtpSimCode] = useState<string | null>(null);
  const [otpMask, setOtpMask] = useState<string | null>(null);
  const [otpMessage, setOtpMessage] = useState<string | null>(null);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [otpLoading, setOtpLoading] = useState(false);

  // State kartu Undangan & Keluar
  const [kodeUndangan, setKodeUndangan] = useState("");
  const [kodeUndanganError, setKodeUndanganError] = useState<
    string | undefined
  >();
  const [logoutLoading, setLogoutLoading] = useState(false);
  const loginCardRef = useRef<HTMLDivElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  async function handleLogout() {
    setLogoutLoading(true);
    try {
      if (!sesiLokalAktif && !modeSimulasiLokal) {
        await fetch("/api/auth/logout", { method: "POST" });
      }
      setSession(null);
      setSesiLokalAktif(false);
      // Beri tahu SiteHeader agar status login di navbar ikut diperbarui.
      window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
      router.refresh();
    } finally {
      setLogoutLoading(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEmailError(undefined);
    setPasswordError(undefined);
    setLoginNotice(null);

    const parsed = loginEmailSchema.safeParse({ email, password });
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      setEmailError(fieldErrors.email?.[0]);
      setPasswordError(fieldErrors.password?.[0]);
      return;
    }

    setLoginLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      // apiOk() mengembalikan body tanpa pembungkus `data` (lib/server/api-response.ts).
      // Hanya `peran` yang dibaca; `user.id` sengaja diabaikan (AGENTS.md #3).
      const json = (await res.json().catch(() => null)) as {
        error?: { code?: string; message?: string };
        user?: { peran?: Peran };
      } | null;

      if (!res.ok || !json?.user) {
        if (modeSimulasiLokal && res.status >= 500) {
          setLoginNotice(
            "Server lokal berjalan dalam mode simulasi tanpa .env.local Supabase. Untuk mencoba alur pelapor terverifikasi gunakan tab OTP Pelapor (Simulasi), atau buka pratinjau Dashboard Sekolah.",
          );
          return;
        }
        setLoginNotice(
          json?.error?.message ?? "Email atau kata sandi tidak sesuai.",
        );
        return;
      }

      const peran: Peran = json.user.peran ?? "publik";
      const target = nextPath ?? getDefaultRedirectByPeran(peran);
      window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
      router.push(target);
      router.refresh();
    } catch {
      setLoginNotice(
        modeSimulasiLokal
          ? "Server lokal belum terhubung ke Supabase (.env.local). Silakan uji tab OTP Pelapor (Simulasi) atau pratinjau /sekolah."
          : "Gagal terhubung ke server autentikasi. Periksa koneksi internet Anda.",
      );
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleMintaOtp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setHpError(undefined);
    setOtpError(undefined);
    setOtpNotice(null);

    const parsed = requestOtpSimulasiSchema.safeParse({ nomor_hp: nomorHp });
    if (!parsed.success) {
      setHpError(parsed.error.flatten().fieldErrors.nomor_hp?.[0]);
      return;
    }

    if (modeSimulasiLokal) {
      const generated = generateLocalSimOtp(parsed.data.nomor_hp);
      setOtpSimCode(generated);
      setOtpMask(maskPhoneLocal(parsed.data.nomor_hp));
      setOtpRequested(true);
      setOtpMessage(
        "Mode simulasi lokal aktif — tidak ada SMS nyata yang dikirim ke nomor HP.",
      );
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
        error?: { message?: string };
        pesan?: string;
        phone_mask?: string;
        kode_otp_simulasi?: string;
      } | null;

      if (!res.ok || !json || json.error) {
        setOtpNotice(
          json?.error?.message ?? "Gagal meminta kode OTP simulasi.",
        );
        return;
      }

      setOtpSimCode(json.kode_otp_simulasi ?? null);
      setOtpMask(json.phone_mask ?? null);
      setOtpMessage(
        json.pesan ??
          "Kode OTP simulasi berhasil dibuat. Berlaku selama 5 menit.",
      );
      setOtpRequested(true);
    } catch {
      setOtpNotice("Gagal menghubungi layanan OTP simulasi.");
    } finally {
      setOtpLoading(false);
    }
  }

  async function handleVerifikasiOtp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setOtpError(undefined);
    setOtpNotice(null);

    const parsed = verifikasiOtpSimulasiSchema.safeParse({
      nomor_hp: nomorHp,
      kode_otp: kodeOtp,
    });
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      setHpError(fieldErrors.nomor_hp?.[0]);
      setOtpError(fieldErrors.kode_otp?.[0]);
      return;
    }

    if (modeSimulasiLokal) {
      if (!otpSimCode || parsed.data.kode_otp !== otpSimCode) {
        setOtpError("Kode OTP simulasi tidak cocok.");
        return;
      }
      const masked = otpMask ?? maskPhoneLocal(parsed.data.nomor_hp);
      setSession({
        peran: "publik",
        label_identitas: `Pelapor Terverifikasi (${masked})`,
        email: null,
        phone_mask: masked,
        kelas: null,
        sekolah_id: null,
        sppg_id: null,
      });
      setSesiLokalAktif(true);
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

      const json = (await res.json().catch(() => null)) as {
        error?: { message?: string };
        terverifikasi?: boolean;
      } | null;

      if (!res.ok || !json?.terverifikasi) {
        setOtpNotice(
          json?.error?.message ?? "Verifikasi kode OTP gagal. Coba ulangi.",
        );
        return;
      }

      const target = nextPath ?? "/lapor";
      window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
      router.push(target);
      router.refresh();
    } catch {
      setOtpNotice("Gagal memverifikasi kode OTP simulasi.");
    } finally {
      setOtpLoading(false);
    }
  }

  function handleBukaUndangan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = kodeUndangan.trim().toUpperCase();
    if (trimmed.length < 4) {
      setKodeUndanganError(
        "Masukkan kode undangan minimal 4 karakter (contoh: GURU-SIM001).",
      );
      return;
    }
    setKodeUndanganError(undefined);
    router.push(`/undangan/${encodeURIComponent(trimmed)}`);
  }

  // State A: Pengguna sudah masuk
  if (session) {
    const targetUtama = nextPath ?? getDefaultRedirectByPeran(session.peran);
    const labelPeran = PERAN_LABEL[session.peran] ?? session.peran;

    return (
      <div className="space-y-6">
        <Card className="min-w-0 space-y-5 border-primary/30 p-4 sm:p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="primary" icon={ShieldCheck}>
                  Sesi aktif · {labelPeran}
                </Badge>
                {sesiLokalAktif && (
                  <SimulationLabel>Sesi simulasi lokal</SimulationLabel>
                )}
              </div>
              <CardTitle className="break-words text-h2">
                {session.label_identitas}
              </CardTitle>
              <CardDescription className="break-words">
                {session.email
                  ? `Masuk sebagai ${session.email}`
                  : session.phone_mask
                    ? `Nomor terverifikasi ${session.phone_mask} (disimpan terenkripsi hash di server)`
                    : "Sesi akun OmpiCare sedang aktif."}
              </CardDescription>
            </div>
          </div>

          {session.kelas && (
            <p className="rounded-xl border border-line bg-canvas px-4 py-3 text-label text-ink-muted">
              Terdaftar pada kelas{" "}
              <span className="font-semibold text-ink">{session.kelas}</span>{" "}
              (tanpa penyimpanan nama lengkap anak sesuai UU PDP).
            </p>
          )}

          <div className="grid grid-cols-1 gap-2.5 pt-1 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
            <Link
              href={targetUtama}
              className={buttonVariants({
                variant: "primary",
                className: "w-full sm:w-auto",
              })}
            >
              Buka halaman tujuan
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/lapor"
              className={buttonVariants({
                variant: "cta",
                className: "w-full sm:w-auto",
              })}
            >
              Buat laporan sekarang
            </Link>
            <Button
              variant="secondary"
              onClick={handleLogout}
              loading={logoutLoading}
              className="w-full sm:w-auto"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Keluar
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // State B: Belum masuk
  return (
    <div className="space-y-6">
      {modeSimulasiLokal && (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-2xl border border-dashed border-signal bg-signal-soft/60 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1">
            <SimulationLabel>Mode pratinjau simulasi lokal</SimulationLabel>
            <p className="text-label text-ink">
              Lingkungan lokal belum terhubung ke Supabase Auth (`.env.local`
              belum diatur). Fitur OTP simulasi, pratinjau undangan sekolah, dan{" "}
              <Link
                href="/sekolah"
                className="font-semibold text-primary underline underline-offset-2"
              >
                Dashboard Sekolah
              </Link>{" "}
              tetap dapat diuji langsung.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-12 lg:items-start">
        {/* Kolom Utama: Tab Masuk Email / OTP */}
        <div ref={loginCardRef} className="min-w-0 scroll-mt-20 lg:col-span-7">
        <Card className="min-w-0 space-y-5 p-4 sm:p-5 md:p-6">
          <div
            role="tablist"
            aria-label="Metode masuk OmpiCare"
            className="grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-canvas p-1.5"
          >
            <button
              id="tab-masuk-email"
              type="button"
              role="tab"
              aria-selected={activeTab === "email"}
              aria-controls="panel-masuk-email"
              onClick={() => setActiveTab("email")}
              className={cn(
                "flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-caption font-semibold transition-colors sm:gap-2 sm:px-3 sm:text-label",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                activeTab === "email"
                  ? "bg-surface text-ink shadow-sm"
                  : "text-ink-muted hover:text-ink",
              )}
            >
              <Building2 className="size-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Email Akun</span>
              <span className="hidden sm:inline">Email (Sekolah / SPPG / Admin)</span>
            </button>
            <button
              id="tab-masuk-otp"
              type="button"
              role="tab"
              aria-selected={activeTab === "otp"}
              aria-controls="panel-masuk-otp"
              onClick={() => setActiveTab("otp")}
              className={cn(
                "flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-caption font-semibold transition-colors sm:gap-2 sm:px-3 sm:text-label",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                activeTab === "otp"
                  ? "bg-surface text-ink shadow-sm"
                  : "text-ink-muted hover:text-ink",
              )}
            >
              <Smartphone className="size-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">OTP Simulasi</span>
              <span className="hidden sm:inline">OTP Pelapor (Simulasi)</span>
            </button>
          </div>

          {activeTab === "email" ? (
            <div
              id="panel-masuk-email"
              role="tabpanel"
              aria-labelledby="tab-masuk-email"
              className="space-y-5"
            >
              <div className="space-y-1">
                <CardTitle>Masuk Akun Instansi atau Pengawas</CardTitle>
                <CardDescription>
                  Untuk operator sekolah, guru, pengelola SPPG, petugas
                  Puskesmas, admin pengawas, atau akun demo terdaftar.
                </CardDescription>
              </div>

              {loginNotice && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger-soft p-3.5 text-label text-danger"
                >
                  <AlertCircle
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="space-y-2">
                    <p>{loginNotice}</p>
                    {modeSimulasiLokal && (
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href="/sekolah"
                          className={buttonVariants({
                            variant: "secondary",
                            className: "h-11 text-caption",
                          })}
                        >
                          Buka pratinjau Sekolah
                        </Link>
                        <Button
                          variant="ghost"
                          onClick={() => setActiveTab("otp")}
                          className="h-11 text-caption"
                        >
                          Coba OTP Simulasi
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <form onSubmit={handleEmailSubmit} className="space-y-4" noValidate>
                <Field label="Email akun" error={emailError} required>
                  {(p) => (
                    <Input
                      {...p}
                      type="email"
                      autoComplete="email"
                      placeholder="contoh: sdn01@demo.ompicare.id"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (emailError) setEmailError(undefined);
                      }}
                    />
                  )}
                </Field>

                <Field label="Kata sandi" error={passwordError} required>
                  {(p) => (
                    <div className="relative">
                      <Input
                        {...p}
                        ref={passwordInputRef}
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Minimal 6 karakter"
                        className="pr-12"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (passwordError) setPasswordError(undefined);
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword
                            ? "Sembunyikan kata sandi"
                            : "Tampilkan kata sandi"
                        }
                        className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-r-xl text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        {showPassword ? (
                          <EyeOff className="size-4" aria-hidden="true" />
                        ) : (
                          <Eye className="size-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  )}
                </Field>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={loginLoading}
                >
                  <KeyRound className="size-4" aria-hidden="true" />
                  Masuk ke Dashboard
                </Button>
              </form>
            </div>
          ) : (
            <div
              id="panel-masuk-otp"
              role="tabpanel"
              aria-labelledby="tab-masuk-otp"
              className="space-y-5"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle>Masuk Pelapor via OTP</CardTitle>
                  <SimulationLabel>Simulasi demo</SimulationLabel>
                </div>
                <CardDescription>
                  Kamu tetap bisa melapor tanpa akun di halaman Lapor. Jika
                  ingin nomor HP terverifikasi (untuk bobot laporan lebih kuat),
                  gunakan OTP simulasi ini — nomor HP hanya disimpan dalam
                  bentuk hash terenkripsi di server.
                </CardDescription>
              </div>

              {otpNotice && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger-soft p-3.5 text-label text-danger"
                >
                  <AlertCircle
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <p>{otpNotice}</p>
                </div>
              )}

              <form onSubmit={handleMintaOtp} className="space-y-4" noValidate>
                <Field
                  label="Nomor HP Indonesia"
                  hint="Format 08..., +628..., atau 628... (maksimal 3 permintaan OTP per jam pada server live)"
                  error={hpError}
                  required
                >
                  {(p) => (
                    <Input
                      {...p}
                      type="tel"
                      inputMode="tel"
                      placeholder="081234567890"
                      value={nomorHp}
                      onChange={(e) => {
                        setNomorHp(e.target.value);
                        if (hpError) setHpError(undefined);
                      }}
                    />
                  )}
                </Field>

                <Button
                  type="submit"
                  variant={otpRequested ? "secondary" : "primary"}
                  fullWidth
                  loading={otpLoading && !otpRequested}
                >
                  <Smartphone className="size-4" aria-hidden="true" />
                  {otpRequested
                    ? "Kirim Ulang Kode OTP (Simulasi)"
                    : "Kirim Kode OTP (Simulasi)"}
                </Button>
              </form>

              {otpRequested && (
                <div className="space-y-4 rounded-2xl border border-line bg-canvas p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <Badge tone="signal" icon={Sparkles}>
                        OTP Simulasi {otpMask ? `· ${otpMask}` : ""}
                      </Badge>
                      <p className="text-caption text-ink-muted">
                        {otpMessage}
                      </p>
                      {otpSimCode && (
                        <p className="font-mono text-h3 font-bold tracking-widest text-ink">
                          {otpSimCode}
                        </p>
                      )}
                    </div>
                    {otpSimCode && (
                      <Button
                        type="button"
                        variant="secondary"
                        className="w-full shrink-0 sm:w-auto"
                        onClick={() => {
                          setKodeOtp(otpSimCode);
                          setOtpError(undefined);
                        }}
                      >
                        Isi otomatis
                      </Button>
                    )}
                  </div>

                  <form
                    onSubmit={handleVerifikasiOtp}
                    className="space-y-3"
                    noValidate
                  >
                    <Field
                      label="Masukkan 6 digit kode OTP"
                      error={otpError}
                      required
                    >
                      {(p) => (
                        <Input
                          {...p}
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="6 angka OTP"
                          className="font-mono tracking-widest"
                          value={kodeOtp}
                          onChange={(e) => {
                            setKodeOtp(e.target.value.replace(/\D/g, ""));
                            if (otpError) setOtpError(undefined);
                          }}
                        />
                      )}
                    </Field>

                    <Button
                      type="submit"
                      variant="cta"
                      size="lg"
                      fullWidth
                      loading={otpLoading}
                    >
                      <CheckCircle2 className="size-4" aria-hidden="true" />
                      Verifikasi &amp; Lanjutkan
                    </Button>
                  </form>
                </div>
              )}
            </div>
          )}
        </Card>
        </div>

        {/* Kolom Samping: Kode Undangan + Akun Demo Simulasi */}
        <div className="min-w-0 space-y-5 sm:space-y-6 lg:col-span-5">
          {/* Kartu Kode Undangan */}
          <Card className="min-w-0 space-y-4 p-4 sm:p-5 md:p-6">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <Ticket className="size-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <CardTitle>Punya kode undangan sekolah?</CardTitle>
                <CardDescription>
                  Guru dan siswa yang menerima kode dari operator sekolah dapat
                  mengaktifkan akun di sini.
                </CardDescription>
              </div>
            </div>

            <form onSubmit={handleBukaUndangan} className="space-y-3" noValidate>
              <Field label="Kode undangan" error={kodeUndanganError}>
                {(p) => (
                  <Input
                    {...p}
                    type="text"
                    placeholder="Contoh: GURU-SIM001"
                    className="font-mono uppercase tracking-wider"
                    value={kodeUndangan}
                    onChange={(e) => {
                      setKodeUndangan(e.target.value.toUpperCase());
                      if (kodeUndanganError) setKodeUndanganError(undefined);
                    }}
                  />
                )}
              </Field>
              <Button type="submit" variant="secondary" fullWidth>
                Buka Halaman Undangan
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </form>

            <div className="space-y-2 border-t border-line pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-caption font-medium text-ink-muted">
                  Contoh kode uji cepat:
                </span>
                <SimulationLabel>Simulasi</SimulationLabel>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
                {CONTOH_UNDANGAN_SIMULASI.map((item) => (
                  <Link
                    key={item.kode}
                    href={`/undangan/${item.kode}`}
                    className="inline-flex min-h-[44px] w-full items-center justify-between gap-1.5 rounded-xl border border-line bg-canvas px-3 py-2 text-caption font-medium text-ink transition-colors hover:border-primary/40 hover:bg-primary-soft/50 sm:w-auto sm:justify-start"
                  >
                    <span className="font-mono font-semibold">{item.kode}</span>
                    <span className="text-ink-muted">· {item.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          </Card>

          {/* Kartu Akun Demo (tanpa hardcode kata sandi) */}
          <Card className="min-w-0 space-y-4 p-4 sm:p-5 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-h3">Akun Demo per Peran</CardTitle>
              <SimulationLabel>Data simulasi OmpiCare</SimulationLabel>
            </div>
            <CardDescription>
              Pilih peran untuk mengisi email secara otomatis pada formulir
              masuk. Demi keamanan, kata sandi akun demo disediakan terpisah
              pada dokumen panduan submisi.
            </CardDescription>

            <ul className="divide-y divide-line rounded-xl border border-line bg-canvas">
              {DEMO_ACCOUNTS.map((akun) => (
                <li
                  key={akun.email}
                  className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:py-2.5"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="break-words text-label font-semibold text-ink sm:truncate">
                      {akun.label}
                    </p>
                    <p className="break-all font-mono text-caption text-ink-muted sm:truncate">
                      {akun.email}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setActiveTab("email");
                      setEmail(akun.email);
                      setEmailError(undefined);
                      setLoginNotice(null);
                      loginCardRef.current?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      });
                      setTimeout(() => {
                        passwordInputRef.current?.focus();
                      }, 250);
                    }}
                    className="w-full shrink-0 sm:w-auto sm:border-transparent sm:bg-transparent sm:text-primary sm:hover:bg-primary-soft"
                  >
                    Isi email
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
