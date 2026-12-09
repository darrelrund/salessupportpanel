import "server-only";
import type { DocumentType } from "@prisma/client";
import type { CurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { DOC_TYPES, documentHref } from "@/lib/documents/registry";
import { visibilityFilter } from "@/lib/documents/queries";
import type { Task } from "@/lib/tasks";
import { FORMS } from "@/modules/forms/definitions";
import { REPLY_TEMPLATES, isReplyTemplateKey } from "@/modules/rfq/reply-templates";
import { buildAlerts, type SideAlert } from "./alerts";

export type OpenDocRow = {
  key: DocumentType | "RFQ";
  label: string;
  href: string;
  /** Belum selesai: draf / dikembalikan / dalam review / disetujui tapi belum diarsip (RFQ: baru / diterima). */
  open: number;
  /** Yang sedang menunggu aksi pengguna ini (dari antrean tugas). */
  mine: number;
};

export type SideStackData = { openDocs: OpenDocRow[]; alerts: SideAlert[]; alertTotal: number };

const ROW_ORDER: (DocumentType | "RFQ")[] = ["RFQ", "QUOTATION", "PURCHASE_ORDER", "CREDIT_LIMIT", "CUSTOMER_REGISTRATION"];
const MAX_ALERTS = 8;

/** Data panel kanan: dokumen terbuka per jenis + pesan & alarm, sesuai aturan visibilitas pengguna. */
export async function getSideStack(user: CurrentUser, tasks: Task[], now: Date = new Date()): Promise<SideStackData> {
  const visible = visibilityFilter(user);
  const [grouped, rfqOpen, pendingPos, rejected, replies] = await Promise.all([
    prisma.document.groupBy({
      by: ["type"],
      where: {
        AND: [visible, { OR: [{ status: { in: ["DRAFT", "RETURNED", "IN_REVIEW"] } }, { status: "APPROVED", archivedAt: null }] }],
      },
      _count: { _all: true },
    }),
    prisma.quotationRequest.count({
      where: { status: { in: ["NEW", "ACCEPTED"] }, ...(user.role === "SALES" ? { requestedById: user.id } : {}) },
    }),
    prisma.document.findMany({
      where: { type: "PURCHASE_ORDER", status: "IN_REVIEW" },
      select: { id: true, type: true, title: true, number: true, data: true },
      take: 50,
    }),
    prisma.document.findMany({
      where: { createdById: user.id, status: "REJECTED", updatedAt: { gte: new Date(now.getTime() - 7 * 86_400_000) } },
      select: { id: true, type: true, title: true, number: true },
      orderBy: { updatedAt: "desc" },
      take: 5,
    }),
    prisma.rfqReply.findMany({
      where: { readAt: null, rfq: { requestedById: user.id } },
      select: { template: true, rfq: { select: { id: true, number: true, data: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  // Satu alarm per RFQ; label dari balasan terbaru.
  const unreadReplies = new Map<string, { rfqId: string; rfqNumber: string; customerName: string; label: string; count: number }>();
  for (const r of replies) {
    const row = unreadReplies.get(r.rfq.id);
    if (row) row.count += 1;
    else
      unreadReplies.set(r.rfq.id, {
        rfqId: r.rfq.id,
        rfqNumber: r.rfq.number,
        customerName: (r.rfq.data as { customer?: { name?: string } } | null)?.customer?.name ?? "-",
        label: isReplyTemplateKey(r.template) ? REPLY_TEMPLATES[r.template].label : r.template,
        count: 1,
      });
  }

  const mineByLabel = new Map<string, number>();
  for (const t of tasks) mineByLabel.set(t.typeLabel, (mineByLabel.get(t.typeLabel) ?? 0) + 1);

  // Formulir hanya tampil bila ada yang terbuka / menunggu pengguna, supaya panel tetap ringkas.
  const formRows = FORMS.map((f) => f.type).filter(
    (t) => (grouped.find((g) => g.type === t)?._count._all ?? 0) > 0 || (mineByLabel.get(DOC_TYPES[t].label) ?? 0) > 0,
  );
  const openDocs: OpenDocRow[] = [...ROW_ORDER, ...formRows].map((key) => {
    if (key === "RFQ") return { key, label: "Permintaan (RFQ)", href: "/rfq", open: rfqOpen, mine: mineByLabel.get("RFQ") ?? 0 };
    const cfg = DOC_TYPES[key];
    return {
      key,
      label: cfg.label,
      href: cfg.basePath,
      open: grouped.find((g) => g.type === key)?._count._all ?? 0,
      mine: mineByLabel.get(cfg.label) ?? 0,
    };
  });

  const overLimitPos = pendingPos
    .filter((d) => (d.data as { credit?: { over?: boolean } } | null)?.credit?.over === true)
    .map((d) => ({ id: d.id, title: d.title, number: d.number, href: documentHref(d) }));
  const alerts = buildAlerts({
    tasks,
    overLimitPos,
    recentlyRejected: rejected.map((d) => ({ id: d.id, title: d.title, number: d.number, href: documentHref(d) })),
    unreadReplies: [...unreadReplies.values()],
  });

  return { openDocs, alerts: alerts.slice(0, MAX_ALERTS), alertTotal: alerts.length };
}
