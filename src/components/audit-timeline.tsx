import { ACTION_LABELS, formatDateTime, STATUS_LABELS } from "@/lib/format";
import { RFQ_STATUS_LABELS } from "@/modules/rfq/rules";

type Entry = {
  id: string;
  action: string;
  createdAt: Date;
  actor: { name: string } | null;
  fromStatus: string | null;
  toStatus: string | null;
  note: string | null;
};

const TONE: Record<string, string> = {
  DOCUMENT_APPROVE: "bg-acc border-acc",
  DOCUMENT_REJECT: "bg-bad border-bad",
  DOCUMENT_RETURN: "bg-bad border-bad",
  DOCUMENT_SUBMITTED: "bg-warn border-warn",
  DOCUMENT_RESUBMITTED: "bg-warn border-warn",
  DOCUMENT_SENT: "bg-info border-info",
  DOCUMENT_ARCHIVED: "bg-info border-info",
  RFQ_ACCEPTED: "bg-info border-info",
  RFQ_QUOTED: "bg-acc border-acc",
  RFQ_CANCELLED: "bg-bad border-bad",
  RFQ_REPLIED: "bg-info border-info",
  RFQ_CUSTOMER_LINKED: "bg-info border-info",
  FORM_SECTION_FILLED: "bg-info border-info",
  RFQ_REGISTRATION_CREATED: "bg-info border-info",
};

const statusLabel = (s: string) =>
  STATUS_LABELS[s as keyof typeof STATUS_LABELS] ?? RFQ_STATUS_LABELS[s as keyof typeof RFQ_STATUS_LABELS] ?? s;

/** Jejak audit vertikal (append-only, urut waktu). */
export function AuditTimeline({ entries }: { entries: Entry[] }) {
  if (entries.length === 0) return <p className="text-sm text-mute">Belum ada aktivitas.</p>;
  return (
    <ol className="relative ml-1.5 flex flex-col gap-4 border-l-2 border-line pl-5">
      {entries.map((e) => (
        <li key={e.id} className="relative">
          <span
            aria-hidden="true"
            className={`absolute top-1.5 -left-[27px] h-3 w-3 rounded-full border-2 ${TONE[e.action] ?? "border-mute/60 bg-card"}`}
          />
          <div className="flex flex-wrap items-baseline gap-x-2 text-[13.5px]">
            <span className="font-semibold">{ACTION_LABELS[e.action] ?? e.action}</span>
            <span className="text-mute">oleh {e.actor?.name ?? "sistem"}</span>
          </div>
          <div className="text-[12.5px] text-mute tabular-nums">
            {formatDateTime(e.createdAt)}
            {e.toStatus && e.fromStatus !== e.toStatus && (
              <> · {e.fromStatus ? `${statusLabel(e.fromStatus)} → ` : ""}{statusLabel(e.toStatus)}</>
            )}
          </div>
          {e.note && <p className="mt-1 text-[13.5px] italic text-mute">“{e.note}”</p>}
        </li>
      ))}
    </ol>
  );
}
