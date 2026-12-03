/**
 * "Pesan & alarm" di panel kanan (gaya SAP B1 "Meddelelser og alarmer"). Murni supaya bisa dites.
 * Alarm hanya MENANDAI dan menautkan ke dokumen; tidak pernah memicu aksi.
 */
export type AlertTone = "bad" | "warn" | "info";
export type SideAlert = { key: string; tone: AlertTone; title: string; detail: string; href: string };

type TaskLike = {
  key: string;
  category: string;
  todo: string;
  title: string;
  number: string | null;
  href: string;
  sla: { state: "ok" | "soon" | "late"; label: string } | null;
  status: { label: string };
};
type DocLike = { id: string; title: string; number: string | null; href: string };

const ORDER: Record<AlertTone, number> = { bad: 0, warn: 1, info: 2 };
const ref = (number: string | null, title: string) => `${number ?? "Draf"} · ${title}`;

export function buildAlerts(input: {
  tasks: readonly TaskLike[];
  /** PO menunggu approval yang melebihi credit limit (terlihat oleh pengguna). */
  overLimitPos: readonly DocLike[];
  /** Dokumen milik pengguna yang ditolak baru-baru ini. */
  recentlyRejected: readonly DocLike[];
  /** Balasan SSS yang belum dibaca Sales pembuat RFQ (satu per RFQ, yang terbaru). */
  unreadReplies?: readonly { rfqId: string; rfqNumber: string; customerName: string; label: string; count: number }[];
}): SideAlert[] {
  const alerts: SideAlert[] = [];
  for (const t of input.tasks) {
    if (t.sla?.state === "late") {
      alerts.push({ key: `late:${t.key}`, tone: "bad", title: `Lewat SLA: ${t.todo}`, detail: `${ref(t.number, t.title)} · ${t.sla.label}`, href: t.href });
    } else if (t.sla?.state === "soon") {
      alerts.push({ key: `soon:${t.key}`, tone: "warn", title: `Hampir lewat SLA: ${t.todo}`, detail: `${ref(t.number, t.title)} · ${t.sla.label}`, href: t.href });
    }
    if (t.category === "draft" && t.status.label === "Dikembalikan") {
      alerts.push({ key: `returned:${t.key}`, tone: "warn", title: "Dikembalikan untuk revisi", detail: ref(t.number, t.title), href: t.href });
    }
  }
  for (const d of input.overLimitPos) {
    alerts.push({ key: `over:${d.id}`, tone: "warn", title: "PO melebihi credit limit", detail: ref(d.number, d.title), href: d.href });
  }
  for (const d of input.recentlyRejected) {
    alerts.push({ key: `rejected:${d.id}`, tone: "info", title: "Ditolak", detail: ref(d.number, d.title), href: d.href });
  }
  for (const r of input.unreadReplies ?? []) {
    alerts.push({
      key: `reply:${r.rfqId}`,
      tone: "info",
      title: r.count > 1 ? `${r.count} balasan baru dari SSS` : `Balasan SSS: ${r.label}`,
      detail: `${r.rfqNumber} · ${r.customerName}`,
      href: `/rfq/${r.rfqId}#balas`,
    });
  }
  return alerts.sort((a, b) => ORDER[a.tone] - ORDER[b.tone]);
}
