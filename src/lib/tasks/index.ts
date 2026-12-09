import { prisma } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth";
import { getTaskQueue } from "@/lib/approval/queue";
import { stepLabel } from "@/lib/approval/engine";
import {
  canDoFollowup,
  documentHref,
  DOC_TYPES,
  followupConfig,
  followupSla,
  followupStart,
  nextFollowup,
} from "@/lib/documents/registry";
import { statusPill } from "@/lib/documents/status";
import { approvalSla, evaluateSla, SLA_RULES, type SlaInfo } from "@/lib/sla";
import { RFQ_STATUS_LABELS, RFQ_STATUS_STYLES } from "@/modules/rfq/rules";

/**
 * Antrean tugas gabungan per pengguna: approval yang menunggu perannya, draf/revisi miliknya,
 * langkah setelah approval (kirim/arsip), dan RFQ untuk SSS. SLA hanya menandai, tidak memicu aksi.
 */
export type Task = {
  key: string;
  category: "approval" | "followup" | "draft" | "rfq";
  typeLabel: string;
  title: string;
  number: string | null;
  href: string;
  todo: string;
  actionLabel: string;
  primary: boolean;
  createdByName: string;
  updatedAt: Date;
  sla: SlaInfo | null;
  status: { label: string; className: string };
};

const SLA_ORDER = { late: 0, soon: 1, ok: 2 } as const;

export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.sla && b.sla) {
      const byState = SLA_ORDER[a.sla.state] - SLA_ORDER[b.sla.state];
      return byState !== 0 ? byState : a.sla.dueAt.getTime() - b.sla.dueAt.getTime();
    }
    if (a.sla) return -1;
    if (b.sla) return 1;
    return a.updatedAt.getTime() - b.updatedAt.getTime();
  });
}

export async function getTasks(user: CurrentUser, now: Date = new Date()): Promise<Task[]> {
  const [queue, approved, rfqs] = await Promise.all([
    getTaskQueue(user),
    prisma.document.findMany({
      where: { status: "APPROVED", archivedAt: null },
      include: { createdBy: { select: { name: true } } },
    }),
    user.role === "SSS"
      ? prisma.quotationRequest.findMany({
          where: { OR: [{ status: "NEW" }, { status: "ACCEPTED", assignedToId: user.id }] },
          include: { requestedBy: { select: { name: true } } },
        })
      : Promise.resolve([]),
  ]);

  const tasks: Task[] = [];

  for (const doc of queue) {
    const review = doc.status === "IN_REVIEW" && !!doc.currentRole;
    tasks.push({
      key: doc.id,
      category: review ? "approval" : "draft",
      typeLabel: DOC_TYPES[doc.type].label,
      title: doc.title,
      number: doc.number,
      href: documentHref(doc),
      todo: review ? stepLabel(doc.currentRole!) : doc.status === "RETURNED" ? "Revisi & ajukan ulang" : "Lengkapi & ajukan",
      actionLabel: review ? "Tinjau" : doc.status === "RETURNED" ? "Perbaiki" : "Lanjutkan",
      primary: review,
      createdByName: doc.createdBy.name,
      updatedAt: doc.updatedAt,
      sla: review ? evaluateSla(approvalSla(doc.currentRole!), doc.currentStepSince ?? doc.updatedAt, now) : null,
      status: statusPill(doc),
    });
  }

  for (const doc of approved) {
    const step = nextFollowup(doc);
    if (!step || !canDoFollowup(doc, user, step)) continue;
    const start = followupStart(doc, step);
    tasks.push({
      key: `${doc.id}:${step}`,
      category: "followup",
      typeLabel: DOC_TYPES[doc.type].label,
      title: doc.title,
      number: doc.number,
      href: documentHref(doc),
      todo: followupConfig(doc.type, step).todo,
      actionLabel: "Buka",
      primary: true,
      createdByName: doc.createdBy.name,
      updatedAt: doc.updatedAt,
      sla: start ? evaluateSla(followupSla(step), start, now) : null,
      status: statusPill(doc),
    });
  }

  for (const rfq of rfqs) {
    const isNew = rfq.status === "NEW";
    tasks.push({
      key: rfq.id,
      category: "rfq",
      typeLabel: "RFQ",
      title: `RFQ ${(rfq.data as { customer?: { name?: string } }).customer?.name ?? ""}`.trim(),
      number: rfq.number,
      href: `/rfq/${rfq.id}`,
      todo: isNew
        ? "Terima RFQ (balas penerimaan)"
        : rfq.customerId
          ? "Buat Quotation dari RFQ"
          : "Customer baru: daftarkan & hubungkan ke Odoo",
      actionLabel: isNew ? "Terima" : rfq.customerId ? "Buat Quotation" : "Buka",
      primary: true,
      createdByName: rfq.requestedBy.name,
      updatedAt: rfq.updatedAt,
      sla: isNew ? evaluateSla(SLA_RULES.rfqAccept, rfq.createdAt, now) : null,
      status: { label: RFQ_STATUS_LABELS[rfq.status], className: RFQ_STATUS_STYLES[rfq.status] },
    });
  }

  return sortTasks(tasks);
}
