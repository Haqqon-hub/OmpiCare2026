import {
  CircleCheck,
  FileCheck2,
  FlaskConical,
  HeartHandshake,
  Radar,
  ShieldCheck,
  TriangleAlert,
  XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { LevelKasus, TingkatLaporan } from "@/lib/supabase/types";
import type { TimelineLogItem } from "@/lib/lacak-types";
import { PERAN_LABEL, formatTanggalWaktu } from "@/lib/format";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/cn";

type StepTone = "primary" | "warning" | "danger" | "signal" | "pending";

interface TimelineStep {
  key: string;
  label: string;
  description: string;
  icon: LucideIcon;
  reached: boolean;
  current: boolean;
  tone: StepTone;
  log?: TimelineLogItem | null;
}

const TONE_CIRCLE: Record<StepTone, string> = {
  primary: "bg-primary text-white border-primary",
  warning: "bg-warning-soft text-warning border-warning/40",
  danger: "bg-danger-soft text-danger border-danger/40",
  signal: "bg-signal-soft text-signal-text border-signal/40",
  pending: "bg-canvas text-ink-muted border-line",
};

function findLog(
  logs: TimelineLogItem[],
  predicate: (l: TimelineLogItem) => boolean,
): TimelineLogItem | undefined {
  return logs.find(predicate);
}

function buildSteps({
  tingkat,
  level,
  logs,
  dikirimAt,
  hasLab,
}: {
  tingkat: TingkatLaporan;
  level: LevelKasus | null;
  logs: TimelineLogItem[];
  dikirimAt: string;
  hasLab: boolean;
}): TimelineStep[] {
  const diterimaLog =
    findLog(logs, (l) => l.aksi === "laporan_diterima") ?? logs[0] ?? null;

  if (tingkat === "apresiasi" && !level) {
    return [
      {
        key: "apresiasi_diterima",
        label: "Apresiasi diterima",
        description: "Laporan positif sudah masuk dan diverifikasi sistem.",
        icon: HeartHandshake,
        reached: true,
        current: false,
        tone: "primary",
        log: diterimaLog ?? {
          id: "apresiasi-1",
          aktor_peran: "sistem",
          aksi: "laporan_diterima",
          dari: null,
          ke: "apresiasi",
          alasan: "Apresiasi pengguna diterima sistem.",
          created_at: dikirimAt,
        },
      },
      {
        key: "apresiasi_tercatat",
        label: "Tercatat untuk skor kepercayaan dapur",
        description: "Apresiasi berkontribusi pada penilaian konstruktif dapur SPPG.",
        icon: CircleCheck,
        reached: true,
        current: true,
        tone: "primary",
      },
    ];
  }

  const effectiveLevel: LevelKasus = level ?? "masuk";
  const sinyalLog = findLog(logs, (l) => l.ke === "sinyal");
  const konfirmasiLog = findLog(
    logs,
    (l) => l.aksi === "konfirmasi" || l.ke === "waspada",
  );
  const selidikiLog = findLog(logs, (l) => l.ke === "waspada");
  const labLog = findLog(
    logs,
    (l) => l.aksi === "hasil_lab" || l.ke === "terkonfirmasi",
  );
  const selesaiLog = findLog(logs, (l) => l.ke === "selesai");
  const tolakLog = findLog(
    logs,
    (l) => l.ke === "ditolak" || l.aksi.startsWith("tolak"),
  );

  if (effectiveLevel === "ditolak") {
    const reachedSinyal = Boolean(sinyalLog);
    const steps: TimelineStep[] = [
      {
        key: "diterima",
        label: "Diterima",
        description: "Laporan tercatat oleh sistem.",
        icon: FileCheck2,
        reached: true,
        current: false,
        tone: "primary",
        log: diterimaLog,
      },
    ];

    if (reachedSinyal) {
      steps.push({
        key: "sinyal",
        label: "Sinyal",
        description: "Pengecekan awal klaster laporan.",
        icon: Radar,
        reached: true,
        current: false,
        tone: "signal",
        log: sinyalLog,
      });
    }

    steps.push({
      key: "ditolak",
      label: "Laporan tidak dapat diverifikasi",
      description:
        tolakLog?.alasan ??
        "Alasan penolakan dicatat dalam riwayat audit pengawasan.",
      icon: XCircle,
      reached: true,
      current: true,
      tone: "danger",
      log: tolakLog,
    });

    return steps;
  }

  const rank: Record<Exclude<LevelKasus, "ditolak">, number> = {
    masuk: 1,
    sinyal: 2,
    waspada: 4,
    terkonfirmasi: 5,
    selesai: 6,
  };
  const currentRank = rank[effectiveLevel];
  const isLabReached = currentRank >= 5 || hasLab || Boolean(labLog);

  return [
    {
      key: "diterima",
      label: "Diterima",
      description: "Laporan tercatat oleh sistem dan masuk antrean pemantauan.",
      icon: FileCheck2,
      reached: currentRank >= 1,
      current: currentRank === 1,
      tone: currentRank >= 1 ? "primary" : "pending",
      log: diterimaLog,
    },
    {
      key: "sinyal",
      label: "Sinyal",
      description:
        "Ambang laporan independen tercapai; area kecamatan dipantau dan sekolah terkait diberi peringatan.",
      icon: Radar,
      reached: currentRank >= 2,
      current: currentRank === 2,
      tone: currentRank === 2 ? "signal" : currentRank > 2 ? "primary" : "pending",
      log: sinyalLog,
    },
    {
      key: "diverifikasi",
      label: "Diverifikasi",
      description:
        "Laporan atau kondisi di sekolah telah dikonfirmasi pihak berwenang.",
      icon: ShieldCheck,
      reached: currentRank >= 4 || Boolean(konfirmasiLog),
      current: false,
      tone: currentRank >= 4 || Boolean(konfirmasiLog) ? "primary" : "pending",
      log: konfirmasiLog,
    },
    {
      key: "diselidiki",
      label: "Diselidiki",
      description:
        "Status Waspada aktif; petugas memeriksa dapur dan mengambil sampel bila diperlukan.",
      icon: TriangleAlert,
      reached: currentRank >= 4,
      current: currentRank === 4,
      tone: currentRank === 4 ? "warning" : currentRank > 4 ? "primary" : "pending",
      log: selidikiLog,
    },
    {
      key: "hasil_lab",
      label: "Hasil lab",
      description:
        "Hasil uji laboratorium sampel makanan diumumkan secara resmi.",
      icon: FlaskConical,
      reached: isLabReached,
      current: currentRank === 5,
      tone:
        currentRank === 5
          ? "danger"
          : isLabReached
            ? "primary"
            : "pending",
      log: labLog,
    },
    {
      key: "selesai",
      label: "Selesai",
      description:
        "Penanganan dan tindak lanjut kasus telah selesai dilakukan.",
      icon: CircleCheck,
      reached: currentRank >= 6,
      current: currentRank === 6,
      tone: currentRank >= 6 ? "primary" : "pending",
      log: selesaiLog,
    },
  ];
}

export function StatusTimeline({
  tingkat,
  level,
  logs,
  dikirimAt,
  hasLab = false,
}: {
  tingkat: TingkatLaporan;
  level: LevelKasus | null;
  logs: TimelineLogItem[];
  dikirimAt: string;
  hasLab?: boolean;
}) {
  const steps = buildSteps({ tingkat, level, logs, dikirimAt, hasLab });

  return (
    <div className="space-y-6">
      <ol aria-label="Urutan status laporan" className="space-y-0">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          const isLast = idx === steps.length - 1;
          const nextReached = !isLast && steps[idx + 1]?.reached;
          const roleLabel = step.log
            ? (PERAN_LABEL[step.log.aktor_peran ?? "sistem"] ?? "Sistem")
            : null;

          return (
            <li key={step.key} className="relative flex gap-3.5 pb-6 last:pb-0">
              {/* Garis konektor vertikal: solid untuk langkah tercapai, dashed abu-abu untuk langkah belum terjadi */}
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-10 bottom-0 left-[17px] border-l-2",
                    step.reached && nextReached
                      ? "border-primary/40"
                      : "border-dashed border-line",
                  )}
                />
              )}

              <span
                className={cn(
                  "relative z-10 grid size-9 shrink-0 place-items-center rounded-full border",
                  TONE_CIRCLE[step.tone],
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
              </span>

              <div className="min-w-0 flex-1 space-y-1 pt-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p
                    className={cn(
                      "text-label font-semibold",
                      step.reached ? "text-ink" : "text-ink-muted",
                    )}
                  >
                    {step.label}
                  </p>
                  {step.current && (
                    <Badge tone={step.tone === "danger" ? "danger" : step.tone === "warning" ? "warning" : step.tone === "signal" ? "signal" : "primary"}>
                      Status saat ini
                    </Badge>
                  )}
                  {roleLabel && step.reached && (
                    <Badge tone="neutral">{roleLabel}</Badge>
                  )}
                </div>

                <p
                  className={cn(
                    "text-caption",
                    step.reached ? "text-ink-muted" : "text-ink-muted/75",
                  )}
                >
                  {step.log?.alasan ?? step.description}
                </p>

                {step.log?.created_at && step.reached && (
                  <p className="text-caption tabular-nums text-ink-muted">
                    {formatTanggalWaktu(step.log.created_at)}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {/* Catatan log tambahan (misal hak jawab atau konfirmasi berulang) agar transparan */}
      {logs.length > 0 && (
        <div className="space-y-2.5 border-t border-line pt-4">
          <h3 className="text-label font-semibold text-ink">
            Catatan riwayat sistem
          </h3>
          <ul className="space-y-2">
            {logs.map((item) => {
              const role = PERAN_LABEL[item.aktor_peran ?? "sistem"] ?? "Sistem";
              return (
                <li
                  key={item.id}
                  className="rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-caption"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{role}</span>
                    <span className="tabular-nums text-ink-muted">
                      {formatTanggalWaktu(item.created_at)}
                    </span>
                  </div>
                  {item.alasan && (
                    <p className="mt-1 text-ink-muted">{item.alasan}</p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
