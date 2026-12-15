import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Bell, ClipboardCheck, Clock, Search } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardTitle,
  Field,
  Input,
  LEVEL_STYLES,
  LevelBadge,
  SimulationLabel,
  Skeleton,
  Textarea,
  type Level,
} from "@/components/ui";

export const metadata: Metadata = {
  title: "Design System",
  robots: { index: false, follow: false },
};

const colors = [
  { name: "primary", hex: "#047857", className: "bg-primary" },
  { name: "primary-soft", hex: "#ECFDF5", className: "bg-primary-soft" },
  { name: "cta", hex: "#F59E0B", className: "bg-cta" },
  { name: "warning", hex: "#C2410C", className: "bg-warning" },
  { name: "warning-soft", hex: "#FFF7ED", className: "bg-warning-soft" },
  { name: "danger", hex: "#B91C1C", className: "bg-danger" },
  { name: "danger-soft", hex: "#FEF2F2", className: "bg-danger-soft" },
  { name: "signal", hex: "#64748B", className: "bg-signal" },
  { name: "signal-soft", hex: "#F1F5F9", className: "bg-signal-soft" },
  { name: "ink", hex: "#0F172A", className: "bg-ink" },
  { name: "ink-muted", hex: "#475569", className: "bg-ink-muted" },
  { name: "line", hex: "#E2E8F0", className: "bg-line" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-h2 font-bold">{title}</h2>
      {children}
    </section>
  );
}

/** Halaman internal untuk cek design system. Hapus/noindex sebelum submit lomba. */
export default function DesignSystemPage() {
  // Halaman referensi internal tim: hanya tersedia saat development,
  // di build produksi (hosting/penjurian) selalu 404.
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return (
    <main className="mx-auto w-full max-w-page space-y-12 px-4 py-10 md:px-6">
      <header className="space-y-3">
        <SimulationLabel>Halaman internal developer</SimulationLabel>
        <h1 className="text-h1 font-bold tracking-tight md:text-h1-lg">
          Pastikan makanan anak kita aman.
        </h1>
        <p className="max-w-2xl text-ink-muted">
          Preview design system OmpiCare: warna, tipografi, tombol, badge, kartu, form, dan skeleton
          sesuai docs/DESIGN.md.
        </p>
      </header>

      <Section title="Warna">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {colors.map((c) => (
            <div key={c.name} className="space-y-2">
              <div className={`h-16 rounded-xl border border-line ${c.className}`} />
              <div>
                <p className="text-label font-medium">{c.name}</p>
                <p className="text-caption text-ink-muted uppercase">{c.hex}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Tipografi">
        <Card className="space-y-3">
          <p className="font-heading text-h1 font-bold tracking-tight md:text-h1-lg">H1 Jakarta</p>
          <p className="font-heading text-h2 font-bold">H2 · Plus Jakarta Sans 24px</p>
          <p className="font-heading text-h3 font-semibold">H3 · Plus Jakarta Sans 18px</p>
          <p className="font-heading text-stat font-bold tabular-nums">1.284</p>
          <p className="text-body">
            Body · Inter 15px, line-height 1.6. Bahasa tenang, tidak sensasional.
          </p>
          <p className="text-label font-medium">Label form · Inter 14px</p>
          <p className="text-caption font-medium text-ink-muted">Caption / badge · Inter 12px</p>
        </Card>
      </Section>

      <Section title="Tombol">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="cta" size="lg">
            Lapor Sekarang
          </Button>
          <Button>Simpan</Button>
          <Button variant="secondary">
            <Search className="size-4" aria-hidden="true" />
            Cek dapur sekolahku
          </Button>
          <Button variant="ghost">Lihat detail</Button>
          <Button variant="danger">Tolak laporan</Button>
          <Button loading>Mengirim…</Button>
          <Button disabled>Nonaktif</Button>
        </div>
      </Section>

      <Section title="Badge level kasus">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(LEVEL_STYLES) as Level[]).map((level) => (
            <LevelBadge key={level} level={level} />
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="primary" icon={ClipboardCheck}>
            SLHS Aktif s.d. Mar 2027
          </Badge>
          <Badge tone="primary">Tanpa insiden terverifikasi 90 hari</Badge>
          <Badge icon={Clock}>Respons &lt; 24 jam</Badge>
          <SimulationLabel />
        </div>
      </Section>

      <Section title="Kartu bento">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4 md:gap-6">
          <Card className="md:col-span-2">
            <CardDescription>Laporan bulan ini</CardDescription>
            <p className="mt-2 font-heading text-stat font-bold tabular-nums">142</p>
            <p className="mt-1 text-caption text-ink-muted">+12% dari bulan lalu</p>
          </Card>
          <Card>
            <CardDescription>Ditindaklanjuti</CardDescription>
            <p className="mt-2 font-heading text-stat font-bold tabular-nums">87%</p>
            <div className="mt-3 h-2 rounded-full bg-signal-soft">
              <div className="h-2 w-[87%] rounded-full bg-primary" />
            </div>
          </Card>
          <Card>
            <CardDescription>Status hari ini</CardDescription>
            <div className="mt-3">
              <LevelBadge level="aman" />
            </div>
          </Card>
          <Card className="border-l-4 border-l-primary md:col-span-4">
            <CardTitle>Hak Jawab SPPG</CardTitle>
            <CardDescription className="mt-1">
              Contoh kartu tanggapan dapur — border kiri 4px warna primary, selalu tampil di bawah
              ringkasan kasus.
            </CardDescription>
          </Card>
          <Card className="border-warning/30 bg-warning-soft md:col-span-4">
            <div className="flex gap-3">
              <Bell className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
              <div>
                <CardTitle className="text-warning">Peringatan antar-sekolah</CardTitle>
                <p className="mt-1 text-ink">
                  Ada laporan serupa dari sekolah lain yang dilayani dapur yang sama. Mohon
                  Bapak/Ibu periksa menu hari ini.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </Section>

      <Section title="Form">
        <Card className="grid max-w-xl gap-5">
          <Field label="Nama sekolah" hint="Ketik minimal 3 huruf" required>
            {(p) => <Input placeholder="SDN 01 Semarang" {...p} />}
          </Field>
          <Field label="Kode lacak" error="Kode lacak tidak ditemukan">
            {(p) => <Input defaultValue="CD-2612-0000" {...p} />}
          </Field>
          <Field label="Catatan" hint="Maksimal 500 karakter">
            {(p) => (
              <Textarea placeholder="Ceritakan singkat yang kamu lihat" maxLength={500} {...p} />
            )}
          </Field>
        </Card>
      </Section>

      <Section title="Skeleton (loading)">
        <Card className="max-w-sm space-y-3">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="h-3 w-2/3" />
        </Card>
      </Section>
    </main>
  );
}
