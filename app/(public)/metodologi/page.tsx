import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Ban,
  Calculator,
  CheckCircle2,
  FlaskRound,
  Inbox,
  Layers,
  Scale,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import {
  Badge,
  Card,
  CardDescription,
  CardTitle,
  LevelBadge,
  SimulationLabel,
  buttonVariants,
} from "@/components/ui";

export const metadata: Metadata = {
  title: "Metodologi",
  description:
    "Penjelasan transparan cara OmpiCare menghitung skor laporan, level kasus, reputasi pelapor, dan skor kepercayaan dapur SPPG.",
};

const QUICK_LINKS = [
  { href: "#identitas", label: "Identitas & Bobot" },
  { href: "#skor-laporan", label: "Skor Laporan" },
  { href: "#level-kasus", label: "Level Kasus 72 Jam" },
  { href: "#reputasi", label: "Reputasi & Hak Jawab" },
  { href: "#skor-dapur", label: "Skor Dapur 0–100" },
  { href: "#simulasi-mvp", label: "Simulasi MVP" },
];

const ROLE_WEIGHTS = [
  {
    peran: "Publik / Orang tua",
    verifikasi: "Nomor HP + OTP (1 nomor = 1 akun)",
    bobot: "1.0",
  },
  {
    peran: "Siswa",
    verifikasi: "Kode undangan kelas dari akun sekolah (berlaku 7 hari, maks 40 akun)",
    bobot: "1.0",
  },
  {
    peran: "Guru",
    verifikasi: "Kode undangan dari akun sekolah (berlaku 7 hari, sekali pakai)",
    bobot: "3.0",
  },
  {
    peran: "Sekolah",
    verifikasi: "NPSN diverifikasi admin (konfirmator temuan)",
    bobot: "3.0",
  },
  {
    peran: "Puskesmas / Sanitarian",
    verifikasi: "Akun dibuat oleh admin",
    bobot: "5.0",
  },
];

const SCORE_EXAMPLES = [
  {
    kasus: "Orang tua, darurat, dengan foto, akun lama",
    hitung: "1 × 1 × 1.0 × 1.25 × 1",
    skor: "1.25",
  },
  {
    kasus: "Guru, darurat, tanpa bukti tambahan",
    hitung: "3 × 1 × 1.0 × 1.0 × 1",
    skor: "3.00",
  },
  {
    kasus: "Akun baru (< 7 hari), darurat",
    hitung: "1 × 1 × 1.0 × 1.0 × 0.5",
    skor: "0.50",
  },
  {
    kasus: "20 akun baru dari 1 perangkat / HP yang sama",
    hitung: "Laporan pertama 0.5, 19 sisanya dianggap duplikat (0)",
    skor: "0.50",
  },
];

const KITCHEN_SCORE_COMPONENTS = [
  {
    komponen: "Sertifikat SLHS",
    bobot: "40",
    aturan:
      "Aktif = 40 · berakhir < 30 hari = 25 · tidak ada atau kedaluwarsa = 0",
  },
  {
    komponen: "Riwayat insiden 90 hari",
    bobot: "30",
    aturan:
      "30 − 10 per kasus Waspada − 20 per kasus Terkonfirmasi (minimal 0)",
  },
  {
    komponen: "Responsivitas hak jawab",
    bobot: "20",
    aturan:
      "Rata-rata tanggapan < 24 jam = 20 · < 72 jam = 10 · lainnya 0 · tanpa kasus = 20",
  },
  {
    komponen: "Apresiasi 30 hari",
    bobot: "10",
    aturan: "min(10, jumlah laporan apresiasi terverifikasi ÷ 2)",
  },
];

const MVP_SIMULATIONS = [
  {
    fitur: "OTP Pelapor",
    mvp: "Kode OTP tampil langsung di layar / respons simulasi",
    produksi: "Gerbang SMS / WhatsApp resmi",
  },
  {
    fitur: "Validasi NPSN Sekolah",
    mvp: "Daftar NPSN pada data seed simulasi",
    produksi: "API referensi data Kemendikbud",
  },
  {
    fitur: "Puskesmas",
    mvp: "Akun demo terverifikasi",
    produksi: "Integrasi sistem Dinas Kesehatan",
  },
  {
    fitur: "Device hash",
    mvp: "Sidik jari peramban sederhana (user agent + layar)",
    produksi: "Pustaka fingerprint + sinyal risiko",
  },
  {
    fitur: "Notifikasi",
    mvp: "Peringatan di dalam aplikasi (in-app)",
    produksi: "WhatsApp / email / push notification",
  },
];

export default function MetodologiPage() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-8 px-4 py-8 md:px-6 md:py-12">
      {/* Header */}
      <header className="space-y-3">
        <Badge tone="primary" icon={Calculator}>
          Metodologi &amp; Tata Kelola Skor
        </Badge>
        <h1 className="font-display text-h1 font-bold tracking-tight text-ink">
          Cara OmpiCare Menghitung Skor &amp; Level Kasus
        </h1>
        <p className="text-body text-ink-muted">
          Tidak ada sistem pelaporan yang 100% kebal manipulasi. Prinsip desain
          OmpiCare adalah membuat manipulasi{" "}
          <strong className="text-ink">mahal, lambat, dan ketahuan</strong>,
          sambil menjaga keadilan bagi dapur SPPG dan perlindungan pelapor.
        </p>

        {/* Navigasi lompat cepat */}
        <nav
          aria-label="Daftar bagian metodologi"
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

      {/* §1 Identitas Berjenjang */}
      <section id="identitas" className="scroll-mt-20">
        <Card className="space-y-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-h2">
              <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
              1. Identitas Berjenjang &amp; Bobot Dasar
            </CardTitle>
            <CardDescription>
              Semakin terverifikasi perannya di ekosistem sekolah dan layanan
              kesehatan, semakin tinggi bobot dasar laporannya.
            </CardDescription>
          </div>

          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[540px] border-collapse text-left text-label">
              <thead className="border-b border-line bg-canvas text-caption font-semibold text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Peran
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Mekanisme Verifikasi
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Bobot Dasar
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-surface">
                {ROLE_WEIGHTS.map((row) => (
                  <tr key={row.peran}>
                    <td className="px-4 py-3 font-semibold text-ink">
                      {row.peran}
                    </td>
                    <td className="px-4 py-3 text-ink-muted">
                      {row.verifikasi}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-primary">
                      {row.bobot}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-1.5 text-caption text-ink-muted">
            <li>
              • Nomor HP selalu disimpan dalam bentuk{" "}
              <strong className="text-ink">hash (SHA-256 + salt)</strong> di
              server, tidak pernah sebagai teks asli.
            </li>
            <li>
              • Kode undangan guru/siswa berlaku 7 hari dan sewaktu-waktu dapat
              dicabut oleh operator sekolah.
            </li>
          </ul>
        </Card>
      </section>

      {/* §2 Skor Laporan */}
      <section id="skor-laporan" className="scroll-mt-20">
        <Card className="space-y-5">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-h2">
              <Scale className="size-5 text-primary" aria-hidden="true" />
              2. Rumus Skor Laporan (Dihitung di Server)
            </CardTitle>
            <CardDescription>
              Seluruh perhitungan dilakukan secara ketat di server
              (<code className="font-mono text-caption">lib/scoring.ts</code>)
              dan tidak dapat dimodifikasi dari peramban.
            </CardDescription>
          </div>

          <div className="overflow-x-auto rounded-xl border border-primary/25 bg-primary-soft/60 p-4">
            <code className="block whitespace-nowrap font-mono text-label font-semibold text-primary">
              skor_laporan = bobot_peran × faktor_tingkat × faktor_reputasi ×
              faktor_bukti × faktor_independensi
            </code>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-canvas p-3.5 space-y-1">
              <p className="font-mono text-caption font-semibold text-ink">
                faktor_tingkat
              </p>
              <p className="text-caption text-ink-muted">
                Darurat = <strong className="text-ink">1.0</strong> · Kualitas
                (basi/benda asing/kotor) = <strong className="text-ink">0.5</strong>{" "}
                · Porsi kurang &amp; Apresiasi ={" "}
                <strong className="text-ink">0</strong> (tidak masuk klaster
                kedaruratan).
              </p>
            </div>
            <div className="rounded-xl border border-line bg-canvas p-3.5 space-y-1">
              <p className="font-mono text-caption font-semibold text-ink">
                faktor_reputasi
              </p>
              <p className="text-caption text-ink-muted">
                Rentang <strong className="text-ink">0.5 – 1.5</strong>. Akun
                baru memulai dari nilai netral{" "}
                <strong className="text-ink">1.0</strong>.
              </p>
            </div>
            <div className="rounded-xl border border-line bg-canvas p-3.5 space-y-1">
              <p className="font-mono text-caption font-semibold text-ink">
                faktor_bukti
              </p>
              <p className="text-caption text-ink-muted">
                Dasar <strong className="text-ink">1.0</strong> +{" "}
                <strong className="text-ink">0.25</strong> (foto lolos moderasi,
                timestamp ≤ 48 jam) + <strong className="text-ink">0.5</strong>{" "}
                (bukti medis), maksimal <strong className="text-ink">1.75</strong>.
              </p>
            </div>
            <div className="rounded-xl border border-line bg-canvas p-3.5 space-y-1">
              <p className="font-mono text-caption font-semibold text-ink">
                faktor_independensi
              </p>
              <p className="text-caption text-ink-muted">
                Normal <strong className="text-ink">1.0</strong> · Akun &lt; 7
                hari = <strong className="text-ink">0.5</strong> · Duplikat ={" "}
                <strong className="text-ink">0</strong> · Jarak &gt; 10 km dari
                sekolah dikali <strong className="text-ink">0.5</strong>.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-canvas p-4 space-y-1.5 text-caption text-ink-muted">
            <p className="font-semibold text-ink">
              Aturan duplikat (skor menjadi 0, catatan tetap tersimpan):
            </p>
            <p>
              • Akun yang sama sudah melapor untuk dapur yang sama dalam{" "}
              <strong className="text-ink">24 jam</strong> terakhir, atau
            </p>
            <p>
              • Perangkat (<code className="font-mono">device_hash</code>) atau
              alamat IP yang sama sudah mengirim laporan untuk dapur yang sama
              dalam <strong className="text-ink">1 jam</strong> terakhir.
            </p>
            <p>
              • Tanggal kejadian maksimal{" "}
              <strong className="text-ink">48 jam</strong> sebelum laporan
              dikirim.
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-label font-semibold text-ink">
              Contoh Simulasi Perhitungan:
            </p>
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[540px] border-collapse text-left text-label">
                <thead className="border-b border-line bg-canvas text-caption font-semibold text-ink-muted">
                  <tr>
                    <th scope="col" className="px-4 py-2.5">
                      Skenario Laporan
                    </th>
                    <th scope="col" className="px-4 py-2.5">
                      Perhitungan
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Skor
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line bg-surface">
                  {SCORE_EXAMPLES.map((row) => (
                    <tr key={row.kasus}>
                      <td className="px-4 py-2.5 text-ink">{row.kasus}</td>
                      <td className="px-4 py-2.5 font-mono text-caption text-ink-muted">
                        {row.hitung}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold text-ink">
                        {row.skor}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-caption text-ink-muted">
              Serangan 20 akun dari satu perangkat hanya menghasilkan skor total{" "}
              <strong className="text-ink">0.50</strong> — jauh lebih kecil
              daripada satu laporan dari akun guru terverifikasi (
              <strong className="text-ink">3.00</strong>).
            </p>
          </div>
        </Card>
      </section>

      {/* §3 Level Kasus 72 Jam */}
      <section id="level-kasus" className="scroll-mt-20">
        <Card className="space-y-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-h2">
              <Layers className="size-5 text-primary" aria-hidden="true" />
              3. Penggabungan Kasus (Jendela 72 Jam) &amp; Level Publik
            </CardTitle>
            <CardDescription>
              Laporan untuk dapur SPPG yang sama dalam jendela{" "}
              <strong className="text-ink">72 jam</strong> digabung menjadi satu
              kasus. Level dimiliki oleh kasus, bukan laporan tunggal.
            </CardDescription>
          </div>

          <div className="space-y-3">
            <div className="flex flex-col gap-2 rounded-xl border border-line bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <Badge tone="neutral" icon={Inbox}>
                  Masuk (Internal)
                </Badge>
                <p className="text-label text-ink">
                  Syarat: ≥ 1 laporan masuk.
                </p>
                <p className="text-caption text-ink-muted">
                  Tidak tampil di publik; hanya terlihat oleh admin dan sekolah
                  terkait.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <LevelBadge level="sinyal" />
                <p className="text-label text-ink">
                  Syarat: Total skor 24 jam ≥ <strong>3.0</strong> dan ≥{" "}
                  <strong>2</strong> pelapor independen.
                </p>
                <p className="text-caption text-ink-muted">
                  Muncul sebagai area abu-abu tingkat kecamatan{" "}
                  <strong className="text-ink">tanpa nama dapur SPPG</strong>.
                  Sistem mengirim peringatan antar-sekolah ke sekolah lain di
                  dapur yang sama untuk melakukan pemeriksaan pencegahan.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <LevelBadge level="waspada" />
                <p className="text-label text-ink">
                  Syarat: Dikonfirmasi sekolah/guru terverifikasi atau Puskesmas,
                  dan disetujui admin.
                </p>
                <p className="text-caption text-ink-muted">
                  Nama dapur, badge status, dan kolom hak jawab resmi SPPG
                  ditampilkan secara terbuka.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <LevelBadge level="terkonfirmasi" />
                <p className="text-label text-ink">
                  Syarat: Hasil laboratorium diunggah Puskesmas atau admin dan
                  menyatakan positif.
                </p>
                <p className="text-caption text-ink-muted">
                  Status eskalasi tertinggi beserta ringkasan hasil pemeriksaan
                  laboratorium.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <LevelBadge level="selesai" />
                <p className="text-label text-ink">
                  Syarat: Tindak lanjut dicatat (perbaikan, sanksi, atau
                  dinyatakan negatif).
                </p>
                <p className="text-caption text-ink-muted">
                  Jika hasil lab negatif, kasus ditutup dengan label{" "}
                  <strong className="text-ink">Selesai — tidak terbukti</strong>{" "}
                  dan tidak mengurangi skor kepercayaan dapur.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 rounded-xl border border-line bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <Badge tone="danger" icon={Ban}>
                  Ditolak
                </Badge>
                <p className="text-label text-ink">
                  Admin menolak dengan alasan tercatat.
                </p>
                <p className="text-caption text-ink-muted">
                  Tidak tampil di daftar kasus aktif dan hanya dihitung pada
                  statistik halaman Transparansi.
                </p>
              </div>
            </div>
          </div>
        </Card>
      </section>

      {/* §4 Reputasi & Hak Jawab */}
      <section id="reputasi" className="scroll-mt-20">
        <Card className="space-y-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-h2">
              <CheckCircle2 className="size-5 text-primary" aria-hidden="true" />
              4. Reputasi Pelapor &amp; Hak Jawab SPPG
            </CardTitle>
          </div>

          <div className="overflow-x-auto rounded-xl border border-line bg-canvas p-4">
            <code className="block whitespace-nowrap font-mono text-label font-semibold text-ink">
              reputasi = clamp(1.0 + 0.1 × laporan_terverifikasi − 0.25 ×
              laporan_ditolak_palsu, 0.5, 1.5)
            </code>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5 rounded-xl border border-line p-4">
              <p className="text-label font-semibold text-ink">
                Perlindungan Pelapor Jujur
              </p>
              <p className="text-caption text-ink-muted">
                Hanya penolakan dengan alasan{" "}
                <strong className="text-ink">terindikasi palsu</strong> yang
                menurunkan reputasi. Penolakan karena{" "}
                <strong className="text-ink">tidak cukup bukti</strong> tidak
                menurunkan reputasi, dan skor reputasi tidak pernah ditampilkan
                ke publik.
              </p>
            </div>
            <div className="space-y-1.5 rounded-xl border border-line p-4">
              <p className="text-label font-semibold text-ink">
                Hak Jawab Berimbang Dapur SPPG
              </p>
              <p className="text-caption text-ink-muted">
                SPPG berhak menanggapi setiap kasus mulai level Sinyal dengan
                teks dan bukti (hasil lab, foto dapur, sertifikat). Tanggapan
                tampil tanpa disunting admin; tanggapan cepat (&lt; 24 jam)
                menambah skor kepercayaan.
              </p>
            </div>
          </div>
        </Card>
      </section>

      {/* §5 Skor Kepercayaan Dapur */}
      <section id="skor-dapur" className="scroll-mt-20">
        <Card className="space-y-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-h2">
              <TrendingUp className="size-5 text-primary" aria-hidden="true" />
              5. Skor Kepercayaan Dapur SPPG (0–100)
            </CardTitle>
            <CardDescription>
              Kategori label: <strong className="text-primary">≥ 80 Baik</strong>{" "}
              · <strong className="text-warning">60–79 Cukup</strong> ·{" "}
              <strong className="text-danger">&lt; 60 Perlu perhatian</strong>.
            </CardDescription>
          </div>

          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[540px] border-collapse text-left text-label">
              <thead className="border-b border-line bg-canvas text-caption font-semibold text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Komponen
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Bobot Maks
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Cara Perhitungan
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-surface">
                {KITCHEN_SCORE_COMPONENTS.map((row) => (
                  <tr key={row.komponen}>
                    <td className="px-4 py-3 font-semibold text-ink">
                      {row.komponen}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-primary">
                      {row.bobot}
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{row.aturan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {/* §6 Cakupan Simulasi MVP */}
      <section id="simulasi-mvp" className="scroll-mt-20">
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-h2">
                <FlaskRound className="size-5 text-primary" aria-hidden="true" />
                6. Fitur yang Disimulasikan pada Prototipe MVP
              </CardTitle>
              <CardDescription>
                Komponen integrasi eksternal pada tahap lomba ditandai secara
                jujur sebagai simulasi OmpiCare.
              </CardDescription>
            </div>
            <SimulationLabel />
          </div>

          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[540px] border-collapse text-left text-label">
              <thead className="border-b border-line bg-canvas text-caption font-semibold text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Fitur
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Mode MVP
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Rencana Produksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-surface">
                {MVP_SIMULATIONS.map((row) => (
                  <tr key={row.fitur}>
                    <td className="px-4 py-3 font-semibold text-ink">
                      {row.fitur}
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{row.mvp}</td>
                    <td className="px-4 py-3 text-ink-muted">{row.produksi}</td>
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
          href="/transparansi"
          className={buttonVariants({ variant: "secondary" })}
        >
          Lihat Statistik Transparansi
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
        <Link
          href="/privasi"
          className={buttonVariants({ variant: "primary" })}
        >
          Baca Kebijakan Privasi (UU PDP)
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </main>
  );
}
