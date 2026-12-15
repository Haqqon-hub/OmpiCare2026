import {
  ClipboardCheck,
  Clock,
  HeartHandshake,
  ShieldCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { SppgBadgeItem } from "@/lib/sppg-types";
import { Badge } from "@/components/ui";

const BADGE_ICON: Record<SppgBadgeItem["kind"], LucideIcon> = {
  slhs: ClipboardCheck,
  insiden_90: ShieldCheck,
  respons: Clock,
  apresiasi: HeartHandshake,
};

export function BadgeList({ badges }: { badges: SppgBadgeItem[] }) {
  if (badges.length === 0) return null;

  return (
    <ul
      aria-label="Indikator terverifikasi dapur"
      className="flex flex-wrap gap-2"
    >
      {badges.map((b) => (
        <li key={`${b.kind}-${b.label}`}>
          <Badge tone={b.tone} icon={BADGE_ICON[b.kind]}>
            {b.label}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
