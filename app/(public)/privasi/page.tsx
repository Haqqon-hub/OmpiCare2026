import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  Clock,
  EyeOff,
  FileCheck2,
  ImageOff,
  Lock,
  Shield,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import {
  Badge,
  Card,
  CardDescription,
  CardTitle,
  buttonVariants,
} from "@/components/ui";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description:
    "Kebijakan privasi dan perlindungan data pribadi serta data anak di OmpiCare sesuai UU No. 27 Tahun 2022 (UU PDP).",
};

const QUICK_LINKS = [
  { href: "#minimisasi", label: "Minimisasi Data" },
  { href: "#data-anak", label: "Data Anak" },
  { href: "#perlindungan-pelapor", label: "Anonimitas Pelapor" },
  { href: "#moderasi-foto", label: "Foto & EXIF" },
  { href: "#retensi-hak", label: "Retensi & Hak Subjek" },
  { href: "#keamanan", label: "Keamanan & Batas Laju" },
];

const RATE_LIMITS = [
  { aksi: "Kirim laporan", batas: "3 per akun per hari · 10 per IP per jam" },
  { aksi: "Minta kode OTP", batas: "3 per nomor HP per jam" },
  { aksi: "Tanggapan dapur SPPG", batas: "5 per kasus" },
];

export default function PrivasiPage() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-8 px-4 py-8 md:px-6 md:py-12">
      {/* Header */}
      <header className="space-y-3">
        <Badge tone="primary" icon={Lock}>
          Kepatuhan UU No. 27 Tahun 2022 (UU PDP)
        </Badge>
        <h1 className="font-display text-h1 font-bold tracking-tight text-ink">
          Kebijakan Privasi &amp; Perlindungan Data
        </h1>
        <p className="text-body text-ink-muted">
          OmpiCare dirancang agar warga sekolah dan orang tua dapat melaporkan
          keamanan pangan secara aman tanpa rasa takut. Kami hanya memproses data
          minimum yang dibutuhkan untuk verifikasi dan tindak lanjut kesehatan
          publik.
        </p>

        {/* Navigasi lompat cepat */}
        <nav
          aria-label="Daftar bagian kebijakan privasi"
          className="flex flex-wrap gap-2 pt-2"
        >
          {QUICK_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="inline-flex min-h-[44px] items-center rounded-xl border border-line bg-surface px-3.5 py-2 text-caption font-medium text-ink transition-colors hover:border-primary/40 hover:bg-primary-soft/50"
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      {/* Ringkasan 4 pilar */}
      <section aria-label="Pilar utama privasi" className="grid gap-4 sm:grid-cols-2">
        <Card className="space-y-2">
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <UserCheck className="size-5" aria-hidden="true" />
          </span>
          <CardTitle>Tanpa Nama Anak &amp; NIK</CardTitle>
          <CardDescription>
            Akun siswa hanya menyimpan asal sekolah dan kelas, tanpa meminta
            nama lengkap anak, foto wajah, NIK, maupun alamat rumah.
          </CardDescription>
        </Card>

        <Card className="space-y-2">
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <EyeOff className="size-5" aria-hidden="true" />
          </span>
          <CardTitle>Dapur Tidak Tahu Siapa Pelapornya</CardTitle>
          <CardDescription>
            Akun SPPG tidak pernah melihat identitas, nomor HP, sekolah spesifik
            pelapor, maupun stempel waktu pasti per laporan.
          </CardDescription>
        </Card>
      </section>

      {/* §1 Minimisasi Data */}
      <section id="minimisasi" className="scroll-mt-20">
        <Card className="space-y-4">
          <CardTitle className="flex items-center gap-2 text-h2">
            <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
            1. Prinsip Minimisasi Data
          </CardTitle>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2.5 rounded-xl border border-primary/25 bg-primary-soft/50 p-4">
              <p className="flex items-center gap-2 text-label font-semibold text-primary">
                <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                Data yang Diproses secara Terbatas
              </p>
              <ul className="space-y-1.5 text-caption text-ink-muted">
                <li>
                  • Hash satu arah (<strong className="text-ink">SHA-256 + salt</strong>)
                  untuk nomor HP OTP, perangkat, dan IP guna mencegah laporan
                  duplikat.
                </li>
                <li>• Asal sekolah dan (khusus akun siswa) kelas.</li>
                <li>
                  • Kategori keluhan pangan, waktu kejadian, serta deskripsi
                  yang sudah disaring dari pola PII.
                </li>
                <li>
                  • Foto makanan/ompreng dan bukti medis yang hanya tayang ke
                  publik setelah lolos moderasi.
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 rounded-xl border border-danger/25 bg-danger-soft/50 p-4">
              <p className="flex items-center gap-2 text-label font-semibold text-danger">
                <Ban className="size-4 shrink-0" aria-hidden="true" />
                Data yang TIDAK PERNAH Dikumpulkan
              </p>
              <ul className="space-y-1.5 text-caption text-ink-muted">
                <li>• Nama lengkap anak / peserta didik pada akun siswa.</li>
                <li>• Foto wajah anak, siswa, atau pelapor.</li>
                <li>• Nomor Induk Kependudukan (NIK) atau nomor KK.</li>
                <li>• Alamat rumah lengkap pelapor atau siswa.</li>
              </ul>
            </div>
          </div>
        </Card>
      </section>

      {/* §2 Perlindungan Data Anak */}
      <section id="data-anak" className="scroll-mt-20">
        <Card className="space-y-3">
          <CardTitle className="flex items-center gap-2 text-h2">
            <Lock className="size-5 text-primary" aria-hidden="true" />
            2. Perlindungan Khusus Data Anak
          </CardTitle>
          <p className="text-body text-ink-muted">
            UU No. 27 Tahun 2022 (UU PDP) menggolongkan data anak sebagai{" "}
            <strong className="text-ink">data pribadi yang bersifat spesifik</strong>.
            Oleh karena itu:
          </p>
          <ul className="space-y-2 text-label text-ink-muted">
            <li>
              • Formulir aktivasi undangan siswa (<code className="font-mono text-caption">/undangan/[kode]</code>)
              dan endpoint <code className="font-mono text-caption">/api/undangan/klaim</code>{" "}
              secara teknis menolak penyimpanan <code className="font-mono text-caption">nama_tampil</code>{" "}
              untuk peran siswa.
            </li>
            <li>
              • Akun siswa hanya menyimpan{" "}
              <strong className="text-ink">sekolah</strong> dan{" "}
              <strong className="text-ink">kelas</strong>.
            </li>
            <li>
              • Pembuatan kode undangan kelas dilakukan oleh akun sekolah resmi,
              dengan pernyataan bahwa pihak sekolah telah memperoleh persetujuan
              wali murid yang sah.
            </li>
          </ul>
        </Card>
      </section>

      {/* §3 Perlindungan Identitas Pelapor */}
      <section id="perlindungan-pelapor" className="scroll-mt-20">
        <Card className="space-y-3">
          <CardTitle className="flex items-center gap-2 text-h2">
            <EyeOff className="size-5 text-primary" aria-hidden="true" />
            3. Perlindungan Identitas Pelapor
          </CardTitle>
          <ul className="space-y-2 text-label text-ink-muted">
            <li>
              • <strong className="text-ink">Pemisahan akses dapur SPPG:</strong>{" "}
              akun pengelola SPPG hanya menerima ringkasan agregat kasus dan
              tidak pernah menerima nama, nomor HP, sekolah spesifik pelapor,
              maupun waktu kirim pasti per laporan.
            </li>
            <li>
              • <strong className="text-ink">Masking di panel admin:</strong>{" "}
              nomor pelapor ditampilkan tersamar (contoh:{" "}
              <code className="font-mono text-caption">08••••••21</code>).
              Membuka nomor tersamar pada investigasi darurat mewajibkan alasan
              tertulis dan langsung tercatat di log audit permanen.
            </li>
            <li>
              • <strong className="text-ink">Anti-penghapusan:</strong> laporan
              tidak dapat dihapus oleh siapa pun melalui aplikasi agar laporan
              warga tidak bisa dihilangkan diam-diam.
            </li>
          </ul>
        </Card>
      </section>

      {/* §4 Moderasi Foto, EXIF & Penyaringan PII */}
      <section id="moderasi-foto" className="scroll-mt-20">
        <Card className="space-y-3">
          <CardTitle className="flex items-center gap-2 text-h2">
            <ImageOff className="size-5 text-primary" aria-hidden="true" />
            4. Moderasi Foto, Penghapusan EXIF &amp; Penyaringan Teks
          </CardTitle>
          <ul className="space-y-2 text-label text-ink-muted">
            <li>
              • Foto bukti disimpan di bucket privat dan{" "}
              <strong className="text-ink">tidak tampil ke publik</strong>{" "}
              sebelum admin memastikan tidak ada wajah, seragam bernama, atau
              data pribadi.
            </li>
            <li>
              • Metadata <strong className="text-ink">EXIF lokasi</strong>{" "}
              dihapus sebelum gambar disimpan untuk tampilan publik; timestamp
              hanya diperiksa untuk memvalidasi batas kejadian ≤ 48 jam lalu
              dibuang.
            </li>
            <li>
              • Catatan teks laporan disaring otomatis oleh server terhadap pola
              nomor HP, alamat email, dan angka menyerupai NIK sebelum
              ditampilkan.
            </li>
          </ul>
        </Card>
      </section>

      {/* §5 Persetujuan, Retensi & Hak Subjek Data */}
      <section id="retensi-hak" className="scroll-mt-20">
        <Card className="space-y-4">
          <CardTitle className="flex items-center gap-2 text-h2">
            <Clock className="size-5 text-primary" aria-hidden="true" />
            5. Persetujuan, Retensi 12 Bulan &amp; Hak Subjek Data
          </CardTitle>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-line bg-canvas p-4 space-y-1.5">
              <p className="flex items-center gap-1.5 text-label font-semibold text-ink">
                <FileCheck2 className="size-4 text-primary" aria-hidden="true" />
                Persetujuan Eksplisit
              </p>
              <p className="text-caption text-ink-muted">
                Setiap pengiriman laporan menyertakan kotak centang persetujuan
                pemrosesan data sesuai kebijakan privasi ini.
              </p>
            </div>

            <div className="rounded-xl border border-line bg-canvas p-4 space-y-1.5">
              <p className="flex items-center gap-1.5 text-label font-semibold text-ink">
                <Clock className="size-4 text-primary" aria-hidden="true" />
                Retensi 12 Bulan
              </p>
              <p className="text-caption text-ink-muted">
                Identitas pelapor dihapus atau dianonimkan{" "}
                <strong className="text-ink">12 bulan</strong> setelah kasus
                selesai. Data agregat kasus tetap disimpan untuk transparansi
                publik.
              </p>
            </div>

            <div className="rounded-xl border border-line bg-canvas p-4 space-y-1.5">
              <p className="flex items-center gap-1.5 text-label font-semibold text-ink">
                <UserCheck className="size-4 text-primary" aria-hidden="true" />
                Hak Subjek Data
              </p>
              <p className="text-caption text-ink-muted">
                Pengguna berhak mengunduh riwayat data akunnya dan meminta
                penghapusan akun (laporan tetap tersimpan dalam keadaan anonim).
              </p>
            </div>
          </div>
        </Card>
      </section>

      {/* §6 Keamanan Teknis & Batas Laju */}
      <section id="keamanan" className="scroll-mt-20">
        <Card className="space-y-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-h2">
              <Shield className="size-5 text-primary" aria-hidden="true" />
              6. Keamanan Teknis &amp; Pembatasan Laju (Rate Limit)
            </CardTitle>
            <CardDescription>
              Seluruh tabel basis data dilindungi{" "}
              <strong className="text-ink">Row Level Security (RLS)</strong>,
              kunci akses admin (<code className="font-mono text-caption">SUPABASE_SERVICE_ROLE_KEY</code>)
              hanya berjalan di server, lalu lintas dienkripsi HTTPS, dan API
              dilindungi pembatasan laju serta verifikasi anti-bot.
            </CardDescription>
          </div>

          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[460px] border-collapse text-left text-label">
              <thead className="border-b border-line bg-canvas text-caption font-semibold text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Jenis Aksi
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Batas Maksimal
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-surface">
                {RATE_LIMITS.map((row) => (
                  <tr key={row.aksi}>
                    <td className="px-4 py-3 font-semibold text-ink">
                      {row.aksi}
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{row.batas}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {/* Tautan lanjutan */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <Link
          href="/metodologi"
          className={buttonVariants({ variant: "secondary" })}
        >
          Baca Metodologi Skor
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/transparansi"
            className={buttonVariants({ variant: "secondary" })}
          >
            Transparansi &amp; CSV
          </Link>
          <Link
            href="/lapor"
            className={buttonVariants({ variant: "cta" })}
          >
            Kirim Laporan Aman
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </main>
  );
}
