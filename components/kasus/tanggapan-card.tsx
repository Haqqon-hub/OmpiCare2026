import { ExternalLink, MessageSquare } from "lucide-react";
import type { TanggapanSppgPublic } from "@/lib/lacak-types";
import { formatTanggalWaktu } from "@/lib/format";
import { Badge, Card, SimulationLabel } from "@/components/ui";

/**
 * Kartu Hak Jawab SPPG sesuai DESIGN.md §4.9:
 * - Border kiri 4px warna primary
 * - Label "Tanggapan Dapur", isi, lampiran bukti, dan waktu
 * - Selalu tampil di bawah ringkasan kasus (tidak disembunyikan)
 */
export function TanggapanCard({
  item,
  isSimulasi = true,
}: {
  item: TanggapanSppgPublic;
  isSimulasi?: boolean;
}) {
  return (
    <Card className="space-y-3 border-l-4 border-l-primary">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="primary" icon={MessageSquare}>
            Tanggapan Dapur
          </Badge>
          {isSimulasi && <SimulationLabel />}
        </div>
        <span className="text-caption tabular-nums text-ink-muted">
          {formatTanggalWaktu(item.created_at)}
        </span>
      </div>

      <p className="whitespace-pre-line text-body text-ink">{item.isi}</p>

      {item.lampiran && item.lampiran.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {item.lampiran.map((url, idx) => {
            const safeUrl =
              url.startsWith("https://") || url.startsWith("/") ? url : null;
            if (!safeUrl) return null;
            return (
              <a
                key={`${item.id}-att-${idx}`}
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-canvas px-3 text-caption font-medium text-primary hover:bg-primary-soft"
              >
                <ExternalLink className="size-3.5" aria-hidden="true" />
                Lampiran tanggapan {idx + 1}
              </a>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export function TanggapanSection({
  items,
  showEmptyNote = false,
  isSimulasi = true,
}: {
  items: TanggapanSppgPublic[];
  showEmptyNote?: boolean;
  isSimulasi?: boolean;
}) {
  if (items.length === 0) {
    if (!showEmptyNote) return null;
    return (
      <Card className="space-y-2 border-l-4 border-l-primary">
        <div className="flex items-center gap-2">
          <Badge tone="primary" icon={MessageSquare}>
            Tanggapan Dapur
          </Badge>
        </div>
        <p className="text-label text-ink-muted">
          Belum ada tanggapan resmi dari pihak dapur. Hak jawab dapur akan
          ditampilkan langsung di bagian ini setelah dikirim.
        </p>
      </Card>
    );
  }

  return (
    <section aria-label="Hak Jawab Dapur SPPG" className="space-y-3">
      {items.map((item) => (
        <TanggapanCard key={item.id} item={item} isSimulasi={isSimulasi} />
      ))}
    </section>
  );
}
