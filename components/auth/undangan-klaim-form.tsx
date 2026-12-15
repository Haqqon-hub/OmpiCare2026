"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  UserCheck,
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
  type UndanganDetailPublic,
} from "@/lib/auth-types";
import { klaimUndanganSchema } from "@/lib/validations/undangan";

type UndanganKlaimFormProps = {
  undangan: UndanganDetailPublic;
};

export function UndanganKlaimForm({ undangan }: UndanganKlaimFormProps) {
  const router = useRouter();
  const isSiswa = undangan.peran === "siswa";

  const [email, setEmail] = useState("");
  const [namaTampil, setNamaTampil] = useState("");
  const [password, setPassword] = useState("");
  const [konfirmasiPassword, setKonfirmasiPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [emailError, setEmailError] = useState<string | undefined>();
  const [namaError, setNamaError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [konfirmasiError, setKonfirmasiError] = useState<string | undefined>();
  const [formNotice, setFormNotice] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [suksesPesan, setSuksesPesan] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEmailError(undefined);
    setNamaError(undefined);
    setPasswordError(undefined);
    setKonfirmasiError(undefined);
    setFormNotice(null);

    const parsed = klaimUndanganSchema.safeParse({
      kode: undangan.kode,
      email: email.trim(),
      password,
      // Kepatuhan UU PDP: jangan pernah mengirim nama_tampil untuk peran siswa
      nama_tampil: isSiswa ? null : namaTampil.trim() || null,
    });

    let hasClientError = false;
    if (!parsed.success) {
      const errs = parsed.error.flatten().fieldErrors;
      setEmailError(errs.email?.[0]);
      setPasswordError(errs.password?.[0]);
      if (!isSiswa) setNamaError(errs.nama_tampil?.[0]);
      hasClientError = true;
    }

    if (password !== konfirmasiPassword) {
      setKonfirmasiError("Konfirmasi kata sandi harus sama dengan kata sandi.");
      hasClientError = true;
    }

    if (hasClientError || !parsed.success) return;

    if (undangan.mode_simulasi_lokal) {
      setSuksesPesan(
        `Aktivasi simulasi untuk akun ${undangan.peran} dengan kode ${undangan.kode} berhasil divalidasi secara lokal (tanpa penyimpanan ke database karena belum terhubung Supabase).`,
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/undangan/klaim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kode: parsed.data.kode,
          email: parsed.data.email,
          password: parsed.data.password,
          nama_tampil: isSiswa ? null : parsed.data.nama_tampil ?? null,
        }),
      });

      // apiOk() mengembalikan body langsung tanpa wrapper `data`.
      const json = (await res.json().catch(() => null)) as {
        error?: { message?: string };
        pesan?: string;
      } | null;

      if (!res.ok || !json || json.error) {
        setFormNotice(
          json?.error?.message ??
            "Gagal mengaktifkan akun dengan kode undangan ini.",
        );
        return;
      }

      setSuksesPesan(
        json.pesan ??
          `Akun ${undangan.peran} berhasil diaktifkan melalui kode undangan sekolah.`,
      );
      window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
      router.refresh();
    } catch {
      setFormNotice(
        "Gagal terhubung ke server saat mengklaim kode undangan.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (suksesPesan) {
    const tujuan = isSiswa ? "/lapor" : "/sekolah";
    const labelTujuan = isSiswa
      ? "Buat laporan sekarang"
      : "Buka Dashboard Sekolah";

    return (
      <Card className="space-y-5 border-primary/30">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="primary" icon={CheckCircle2}>
              Undangan berhasil diklaim
            </Badge>
            {undangan.mode_simulasi_lokal && (
              <SimulationLabel>Simulasi lokal</SimulationLabel>
            )}
          </div>
          <CardTitle className="text-h2">
            Akun {isSiswa ? `Siswa Kelas ${undangan.kelas ?? "-"}` : "Guru"}{" "}
            Siap Digunakan
          </CardTitle>
          <CardDescription>{suksesPesan}</CardDescription>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
          <Link
            href={tujuan}
            className={buttonVariants({
              variant: isSiswa ? "cta" : "primary",
              className: "w-full sm:w-auto",
            })}
          >
            {labelTujuan}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link
            href="/masuk"
            className={buttonVariants({
              variant: "secondary",
              className: "w-full sm:w-auto",
            })}
          >
            Ke halaman Masuk
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <Card className="space-y-5">
      <div className="space-y-1">
        <CardTitle>Aktifkan Akun dengan Kode Undangan</CardTitle>
        <CardDescription>
          {isSiswa
            ? "Isi email dan buat kata sandi untuk mengaktifkan akses pelapor siswa terverifikasi sekolah."
            : "Lengkapi data akun di bawah ini untuk bergabung sebagai guru wali kelas atau perwakilan sekolah."}
        </CardDescription>
      </div>

      {/* Perlindungan data anak (UU PDP) wajib eksplisit untuk siswa */}
      {isSiswa && (
        <div className="flex items-start gap-3 rounded-xl border border-primary/25 bg-primary-soft/60 p-4 text-label text-ink">
          <Lock className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold text-primary">
              Perlindungan Data Anak (UU PDP)
            </p>
            <p className="text-caption leading-relaxed text-ink-muted">
              Akun siswa <strong className="text-ink">tidak</strong> meminta
              atau menyimpan nama lengkap, tanggal lahir, maupun NISN. Sistem
              hanya mencatat asal sekolah dan{" "}
              <strong className="text-ink">
                Kelas {undangan.kelas ?? "-"}
              </strong>{" "}
              untuk menjaga anonimitas pelapor.
            </p>
          </div>
        </div>
      )}

      {formNotice && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger-soft p-3.5 text-label text-danger"
        >
          <AlertCircle
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <p>{formNotice}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {!isSiswa && (
          <Field
            label="Nama tampil guru (opsional)"
            hint="Ditampilkan pada dashboard sekolah agar operator mengenali akun wali kelas."
            error={namaError}
          >
            {(p) => (
              <Input
                {...p}
                type="text"
                maxLength={80}
                placeholder="Contoh: Ibu Sari — Wali Kelas 5A"
                value={namaTampil}
                onChange={(e) => {
                  setNamaTampil(e.target.value);
                  if (namaError) setNamaError(undefined);
                }}
              />
            )}
          </Field>
        )}

        <Field
          label="Email untuk masuk"
          hint={
            isSiswa
              ? "Gunakan email yang dapat diakses untuk masuk nanti; alamat email tidak pernah ditampilkan ke publik."
              : "Gunakan email aktif Bapak/Ibu untuk masuk ke dashboard sekolah."
          }
          error={emailError}
          required
        >
          {(p) => (
            <Input
              {...p}
              type="email"
              autoComplete="email"
              placeholder={
                isSiswa
                  ? "contoh: kelas5a.01@contoh.id"
                  : "contoh: guru.wali@sdn01.sch.id"
              }
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(undefined);
              }}
            />
          )}
        </Field>

        <Field
          label="Kata sandi baru"
          hint="Minimal 8 karakter."
          error={passwordError}
          required
        >
          {(p) => (
            <div className="relative">
              <Input
                {...p}
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Minimal 8 karakter"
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

        <Field
          label="Ulangi kata sandi"
          error={konfirmasiError}
          required
        >
          {(p) => (
            <Input
              {...p}
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Ketik ulang kata sandi"
              value={konfirmasiPassword}
              onChange={(e) => {
                setKonfirmasiPassword(e.target.value);
                if (konfirmasiError) setKonfirmasiError(undefined);
              }}
            />
          )}
        </Field>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          loading={loading}
        >
          <UserCheck className="size-4" aria-hidden="true" />
          Aktifkan Akun {isSiswa ? "Siswa" : "Guru"}
        </Button>
      </form>
    </Card>
  );
}
