"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CircleCheck,
  Clock,
  FileCheck2,
  FileText,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";
import type { SekolahKasusItem } from "@/lib/sekolah-types";
import type { Peran } from "@/lib/supabase/types";
import { formatTanggalWaktu } from "@/lib/format";
import { konfirmasiKasusSchema } from "@/lib/validations/kasus";
import {
  Badge,
  Button,
  Card,
  LevelBadge,
  Textarea,
  buttonVariants,
  type Level,
} from "@/components/ui";

type KasusSekolahListProps = {
  items: SekolahKasusItem[];
  peran: Peran;
  modeSimulasiLokal: boolean;
  onConfirmed: (kasusId: string) => void;
};

function KasusBadge({ level }: { level: SekolahKasusItem["level"] }) {
  if (
    level === "sinyal" ||
    level === "waspada" ||
    level === "terkonfirmasi" ||
    level === "selesai"
  ) {
    return <LevelBadge level={level as Level} />;
  }
  if (level === "ditolak") {
    return (
      <Badge tone="danger" icon={XCircle}>
        Tidak dapat diverifikasi
      </Badge>
    );
  }
  return (
    <Badge tone="signal" icon={FileCheck2}>
      Diterima
    </Badge>
  );
}

export function KasusSekolahList({
  items,
  peran,
  modeSimulasiLokal,
  onConfirmed,
}: KasusSekolahListProps) {
  const [openFormId, setOpenFormId] = useState<string | null>(null);
  const [catatan, setCatatan] = useState("");
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canConfirmRole =
    peran === "guru" || peran === "sekolah" || peran === "puskesmas";

  function openForm(kasusId: string) {
    setOpenFormId(kasusId);
    setCatatan("");
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  async function handleSubmitKonfirmasi(
    e: React.FormEvent<HTMLFormElement>,
    kasusId: string,
  ) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsed = konfirmasiKasusSchema.safeParse({
      catatan: catatan.trim() || null,
    });
    if (!parsed.success) {
      setErrorMsg(
        parsed.error.issues[0]?.message ?? "Periksa kembali catatan konfirmasi.",
      );
      return;
    }

    if (modeSimulasiLokal) {
      onConfirmed(kasusId);
      setOpenFormId(null);
      setCatatan("");
      setSuccessMsg(
        "Konfirmasi berhasil dicatat (simulasi). Kasus kini menunggu persetujuan admin untuk dinaikkan ke status Waspada.",
      );
      return;
    }

    setSubmittingId(kasusId);
    try {
      const res = await fetch(
        `/api/kasus/${encodeURIComponent(kasusId)}/konfirmasi`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
        },
      );
      const json = (await res.json()) as {
        pesan?: string;
        error?: { code?: string; message?: string };
      };

      if (res.status === 409 && json.error?.code === "ALREADY_CONFIRMED") {
        onConfirmed(kasusId);
        setOpenFormId(null);
        setSuccessMsg(
          json.error.message ??
            "Bapak/Ibu sudah mengirim konfirmasi untuk kasus ini sebelumnya.",
        );
        return;
      }

      if (!res.ok) {
        setErrorMsg(
          json.error?.message ?? "Gagal mengirim konfirmasi. Silakan coba lagi.",
        );
        return;
      }

      onConfirmed(kasusId);
      setOpenFormId(null);
      setCatatan("");
      setSuccessMsg(
        json.pesan ??
          "Konfirmasi berhasil dicatat. Kasus kini menunggu persetujuan admin.",
      );
    } catch {
      setErrorMsg(
        "Koneksi terputus saat mengirim konfirmasi. Silakan coba lagi.",
      );
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <section aria-labelledby="heading-kasus-sekolah" className="space-y-4">
      <div className="space-y-1">
        <h2 id="heading-kasus-sekolah" className="text-h2 font-bold text-ink">
          Kasus Terkait Dapur Sekolah
        </h2>
        <p className="text-label text-ink-muted">
          Konfirmasi dari Bapak/Ibu membantu admin memverifikasi laporan dan
          menentukan tindak lanjut lebih cepat.
        </p>
      </div>

      {successMsg && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-primary/30 bg-primary-soft p-3.5 text-label text-primary"
        >
          <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{successMsg}</p>
        </div>
      )}

      {items.length === 0 ? (
        <Card className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-label font-semibold text-ink">
              Belum ada kasus pemantauan pada dapur sekolah Bapak/Ibu.
            </p>
            <p className="text-caption text-ink-muted">
              Jika ada keluhan setelah makan MBG, Bapak/Ibu dapat melaporkannya
              langsung.
            </p>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {items.map((k) => {
            const isPublic = k.level !== "masuk" && k.level !== "ditolak";
            const isConfirmable =
              canConfirmRole && k.level !== "selesai" && k.level !== "ditolak";
            const isOpen = openFormId === k.id;

            return (
              <Card key={k.id} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <KasusBadge level={k.level} />
                    {k.menunggu_admin && (
                      <Badge tone="warning" icon={Clock}>
                        Menunggu persetujuan admin
                      </Badge>
                    )}
                    {k.sudah_dikonfirmasi_user && (
                      <Badge tone="primary" icon={CircleCheck}>
                        Sudah dikonfirmasi oleh Bapak/Ibu
                      </Badge>
                    )}
                  </div>
                  <span className="text-caption tabular-nums text-ink-muted">
                    Dibuka {formatTanggalWaktu(k.dibuka_at)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-ink-muted">
                  <span className="inline-flex items-center gap-1">
                    <FileText className="size-3.5" aria-hidden="true" />
                    {k.jumlah_laporan} laporan masuk
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3.5" aria-hidden="true" />
                    {k.pelapor_independen} pelapor independen
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="size-3.5" aria-hidden="true" />
                    {k.jumlah_konfirmasi} konfirmasi sekolah/petugas
                  </span>
                </div>

                {k.ringkasan_tindak_lanjut && (
                  <p className="text-body text-ink">
                    {k.ringkasan_tindak_lanjut}
                  </p>
                )}

                {isOpen && (
                  <form
                    onSubmit={(e) => handleSubmitKonfirmasi(e, k.id)}
                    className="space-y-3 rounded-xl border border-line bg-canvas p-4"
                  >
                    <div className="space-y-1.5">
                      <label
                        htmlFor={`konf-${k.id}`}
                        className="block text-label font-medium text-ink"
                      >
                        Catatan konfirmasi sekolah{" "}
                        <span className="text-ink-muted">(opsional)</span>
                      </label>
                      <Textarea
                        id={`konf-${k.id}`}
                        rows={3}
                        maxLength={1000}
                        value={catatan}
                        onChange={(e) => {
                          setCatatan(e.target.value);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        placeholder="Contoh: 4 siswa kelas 5A mengalami mual setelah makan siang, sampel menu disimpan di UKS."
                      />
                      <p className="text-caption text-ink-muted">
                        Jelaskan temuan singkat di sekolah Bapak/Ibu. Jangan tulis
                        nama lengkap siswa atau data pribadi.
                      </p>
                    </div>

                    {errorMsg && (
                      <p
                        role="alert"
                        className="text-caption font-medium text-danger"
                      >
                        {errorMsg}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="submit"
                        variant="primary"
                        loading={submittingId === k.id}
                      >
                        Kirim konfirmasi
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={submittingId === k.id}
                        onClick={() => {
                          setOpenFormId(null);
                          setErrorMsg(null);
                        }}
                      >
                        Batal
                      </Button>
                    </div>
                  </form>
                )}

                <div className="flex flex-wrap items-center gap-2.5 border-t border-line pt-3">
                  {isConfirmable && !k.sudah_dikonfirmasi_user && !isOpen && (
                    <Button
                      variant="primary"
                      onClick={() => openForm(k.id)}
                    >
                      Konfirmasi kasus ini
                    </Button>
                  )}

                  {isPublic && (
                    <Link
                      href={`/kasus/${k.id}`}
                      className={buttonVariants({ variant: "secondary" })}
                    >
                      Lihat detail kasus
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
