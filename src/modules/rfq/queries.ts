import { prisma } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth";

const include = {
  requestedBy: { select: { name: true } },
  assignedTo: { select: { name: true } },
  quotation: { select: { id: true, number: true, status: true, type: true, currentRole: true, sentAt: true, archivedAt: true } },
  registration: { select: { id: true, number: true, status: true, type: true, currentRole: true, sentAt: true, archivedAt: true } },
  replies: { select: { id: true, readAt: true, createdAt: true }, orderBy: { createdAt: "asc" } },
} as const;

/** Sales melihat RFQ miliknya; peran lain (SSS, leader) melihat semua. */
export async function listRfqs(user: CurrentUser) {
  return prisma.quotationRequest.findMany({
    where: user.role === "SALES" ? { requestedById: user.id } : {},
    include,
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}

export async function getRfqForViewer(user: CurrentUser, id: string) {
  const rfq = await prisma.quotationRequest.findUnique({
    where: { id },
    include: { ...include, replies: { include: { sentBy: { select: { name: true } } }, orderBy: { createdAt: "asc" } } },
  });
  if (!rfq) return null;
  if (user.role === "SALES" && rfq.requestedById !== user.id) return null;
  const auditLogs = await prisma.auditLog.findMany({
    where: { entityType: "QuotationRequest", entityId: rfq.id },
    include: { actor: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });
  return { ...rfq, auditLogs };
}
