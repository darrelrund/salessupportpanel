import type { SlaInfo } from "@/lib/sla";
import { formatDateTime } from "@/lib/format";

const STYLE = { ok: "pill-plain", soon: "pill-warn", late: "pill-bad" } as const;

/** Sisa waktu / keterlambatan SLA. Hanya penanda; tidak ada aksi otomatis. */
export function SlaPill({ sla }: { sla: SlaInfo | null }) {
  if (!sla) return <span className="text-[13px] text-mute">—</span>;
  return (
    <span className={`pill ${STYLE[sla.state]}`} title={`SLA ${sla.rule} · tenggat ${formatDateTime(sla.dueAt)}`}>
      {sla.label}
    </span>
  );
}
