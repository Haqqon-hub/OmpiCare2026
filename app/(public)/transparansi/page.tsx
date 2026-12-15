import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  History,
  Image as ImageIcon,
  Lock,
  Scale,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { ExportCsvCard } from "@/components/transparansi";
import {
  Badge,
  Card,
  CardDescription,
  CardTitle,
  SimulationLabel,
  buttonVariants,
} from "@/components/ui";
import { formatAngka, formatDesimal } from "@/lib/format";
import { getTransparansiData } from "@/lib/server/transparansi-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Transparansi",
  description:
    "Statistik moderasi laporan, akuntabilitas pengawas, dan unduh data terbuka OmpiCare tanpa data pribadi.",
};

function BarItem({
  label,
  value,
  total,
  barClassName,
  hint,
}: {
  label: string;
  value: number;
  total: number;
  barClassName: string;
  hint?: string;
}) {
  const pct = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-label font-medium text-ink">{label}</span>
        <span className="text-label font-semibold text-ink">
          {formatAngka(value)}
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-canvas">
        <div
          className={`h-full rounded-full ${barClassName}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {hint && <p className="text-caption text-ink-muted">{hint}</p>}
    </div>
  );
}

export default async function TransparansiPage() {
  const data = await getTransparansiData();
  const { ringkasan, moderasi } = data;

  const totalKasusTercatat =
    moderasi.kasus_masuk_menunggu +
    moderasi.kasus_diverifikasi +
    moderasi.kasus_ditolak_total;

  const totalBuktiTercatat =
    moderasi.bukti_disetujui +
    moderasi.bukti_menunggu +
    moderasi.bukti_ditolak;

  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8 md:px-6 md:py-12">
      {/* Header */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <SimulationLabel>{data.label_sumber}</SimulationLabel>
          <Badge tone="primary" icon={Scale}>
            Akuntabilitas Publik · SDG 16
          </Badge>
        </div>
        <h1 className="font-display text-h1 font-bold tracking-tight text-ink">
          Transparansi Moderasi &amp; Data Terbuka
        </h1>
        <p className="max-w-3xl text-body text-ink-muted">
          OmpiCare memublikasikan statistik verifikasi kasus, penolakan beserta
          alasannya, moderasi foto, serta data terbuka berformat CSV agar publik
          dan peneliti dapat mengawasi tindak lanjut tanpa membuka identitas
          pelapor.
        </p>
      </header>

      {/* Ringkasan KPI 4 Kartu */}
      <section aria-labelledby="heading-kpi-transparansi" className="space-y-4">
        <h2 id="heading-kpi-transparansi" className="text-h2 font-semibold text-ink">
          Ringkasan Kinerja Verifikasi
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-ink-muted">
              <span className="text-label font-medium">Laporan bulan ini</span>
              <FileText className="size-4 text-primary" aria-hidden="true" />
            </div>
            <p className="font-display text-stat font-bold tabular-nums text-ink">
              {formatAngka(ringkasan.laporan_bulan_ini)}
            </p>
            <p className="text-caption text-ink-muted">
              Total laporan masuk bulan berjalan
            </p>
          </Card>

          <Card className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-ink-muted">
              <span className="text-label font-medium">
                Kasus ditindaklanjuti
              </span>
              <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
            </div>
            <p className="font-display text-stat font-bold tabular-nums text-ink">
              {formatAngka(ringkasan.persentase_ditindaklanjuti)}%
            </p>
            <p className="text-caption text-ink-muted">
              Mencapai tahap Waspada, lab, atau selesai
            </p>
          </Card>

          <Card className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-ink-muted">
              <span className="text-label font-medium">
                Rata-rata waktu respons
              </span>
              <Clock className="size-4 text-primary" aria-hidden="true" />
            </div>
            <p className="font-display text-stat font-bold tabular-nums text-ink">
              {formatDesimal(ringkasan.rata_jam_respons)} jam
            </p>
            <p className="text-caption text-ink-muted">
              Sejak klaster kasus dibuka hingga tindakan pertama
            </p>
          </Card>

          <Card className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-ink-muted">
              <span className="text-label font-medium">Dapur SLHS aktif</span>
              <Award className="size-4 text-primary" aria-hidden="true" />
            </div>
            <p className="font-display text-stat font-bold tabular-nums text-ink">
              {formatAngka(ringkasan.dapur_slhs_aktif)} /{" "}
              {formatAngka(ringkasan.total_dapur)}
            </p>
            <p className="text-caption text-ink-muted">
              Dapur SPPG dengan sertifikat laik higiene aktif
            </p>
          </Card>
        </div>
      </section>

      {/* Statistik Moderasi Kasus & Bukti */}
      <section
        aria-labelledby="heading-moderasi-detail"
        className="grid gap-6 lg:grid-cols-2"
      >
        <Card className="space-y-5">
          <div className="space-y-1">
            <Badge tone="signal" icon={Eye}>
              Statistik Kasus
            </Badge>
            <CardTitle id="heading-moderasi-detail">
              Alur Verifikasi &amp; Penolakan Kasus
            </CardTitle>
            <CardDescription>
              Setiap penolakan wajib disertai alasan yang tercatat di log
              audit. Penolakan karena bukti kurang tidak menghukum reputasi
              pelapor jujur.
            </CardDescription>
          </div>

          <div className="space-y-4">
            <BarItem
              label="Kasus diverifikasi (Waspada / Lab / Selesai)"
              value={moderasi.kasus_diverifikasi}
              total={totalKasusTercatat}
              barClassName="bg-primary"
            />
            <BarItem
              label="Kasus selesai ditangani"
              value={moderasi.kasus_selesai}
              total={totalKasusTercatat}
              barClassName="bg-primary-accent"
            />
            <BarItem
              label="Masuk menunggu verifikasi awal"
              value={moderasi.kasus_masuk_menunggu}
              total={totalKasusTercatat}
              barClassName="bg-signal"
            />
            <BarItem
              label="Ditolak — tidak cukup bukti"
              value={moderasi.kasus_ditolak_tidak_cukup_bukti}
              total={totalKasusTercatat}
              barClassName="bg-warning-accent"
              hint="Reputasi pelapor tetap utuh agar warga tidak takut melapor."
            />
            <BarItem
              label="Ditolak — terindikasi laporan palsu"
              value={moderasi.kasus_ditolak_terindikasi_palsu}
              total={totalKasusTercatat}
              barClassName="bg-danger-accent"
              hint="Menurunkan skor reputasi pengirim sesuai aturan Trust & Safety."
            />
          </div>
        </Card>

        <Card className="space-y-5">
          <div className="space-y-1">
            <Badge tone="primary" icon={ImageIcon}>
              Moderasi Foto &amp; Bukti
            </Badge>
            <CardTitle>Pemeriksaan Bukti sebelum Tampil Publik</CardTitle>
            <CardDescription>
              Foto dari pelapor tidak pernah muncul di halaman publik sebelum
              lolos checklist privasi admin.
            </CardDescription>
          </div>

          <div className="space-y-4">
            <BarItem
              label="Bukti disetujui tayang"
              value={moderasi.bukti_disetujui}
              total={totalBuktiTercatat}
              barClassName="bg-primary"
            />
            <BarItem
              label="Menunggu antrean moderasi"
              value={moderasi.bukti_menunggu}
              total={totalBuktiTercatat}
              barClassName="bg-signal"
            />
            <BarItem
              label="Bukti ditolak (tidak lolos privasi / relevansi)"
              value={moderasi.bukti_ditolak}
              total={totalBuktiTercatat}
              barClassName="bg-danger-accent"
            />
          </div>

          <div className="rounded-xl border border-line bg-canvas p-4 space-y-2">
            <p className="text-label font-semibold text-ink">
              Checklist wajib moderasi bukti:
            </p>
            <ul className="space-y-1.5 text-caption text-ink-muted">
              <li className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 size-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                Tidak memuat wajah anak atau orang di sekitar sekolah.
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 size-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                Tidak memperlihatkan nama/identitas di seragam atau kartu.
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 size-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                Tidak ada data pribadi (nomor HP, alamat rumah, NIK).
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 size-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                Metadata EXIF lokasi dihapus otomatis sebelum file disimpan
                untuk publik.
              </li>
            </ul>
          </div>
        </Card>
      </section>

      {/* Akuntabilitas Pengawas */}
      <section aria-labelledby="heading-akuntabilitas" className="space-y-4">
        <h2 id="heading-akuntabilitas" className="text-h2 font-semibold text-ink">
          Pagar Akuntabilitas Pengawas
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="space-y-2.5">
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <History className="size-5" aria-hidden="true" />
            </span>
            <CardTitle>Log Status Append-Only</CardTitle>
            <CardDescription>
              Semua keputusan admin, Puskesmas, dan sekolah dicatat berurutan di
              tabel <code className="font-mono text-caption">status_log</code>{" "}
              yang tidak dapat diubah maupun dihapus.
            </CardDescription>
          </Card>

          <Card className="space-y-2.5">
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-warning-soft text-warning">
              <UserCheck className="size-5" aria-hidden="true" />
            </span>
            <CardTitle>Persetujuan 2 Admin Berbeda</CardTitle>
            <CardDescription>
              Menolak kasus level Waspada atau menutup kasus Terkonfirmasi lab
              memerlukan persetujuan dua admin berbeda agar kasus tidak dapat
              ditutup sepihak.
            </CardDescription>
          </Card>

          <Card className="space-y-2.5">
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-signal-soft text-signal-text">
              <Lock className="size-5" aria-hidden="true" />
            </span>
            <CardTitle>Laporan Permanen di Basis Data</CardTitle>
            <CardDescription>
              Trigger basis data mencegah penghapusan catatan{" "}
              <code className="font-mono text-caption">laporan</code> oleh siapa
              pun lewat aplikasi, sementara identitas pelapor tetap
              tersembunyi.
            </CardDescription>
          </Card>
        </div>
      </section>

      {/* Ekspor CSV Data Terbuka */}
      <section aria-label="Ekspor data terbuka CSV">
        <ExportCsvCard
          modeSimulasiLokal={data.mode_simulasi_lokal}
          kecamatanOptions={data.kecamatan_options}
          sampelPublik={data.sampel_publik}
        />
      </section>

      {/* Tautan lanjutan */}
      <Card className="flex flex-col gap-4 bg-canvas sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="size-5 text-primary" aria-hidden="true" />
            Ingin melihat rumus penilaian dan perlindungan data?
          </CardTitle>
          <CardDescription>
            Pelajari bobot peran, batas eskalasi kasus, dan kepatuhan UU PDP di
            halaman Metodologi dan Kebijakan Privasi.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            href="/metodologi"
            className={buttonVariants({ variant: "secondary" })}
          >
            Baca Metodologi
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link
            href="/privasi"
            className={buttonVariants({ variant: "primary" })}
          >
            Kebijakan Privasi
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </Card>
    </main>
  );
}
