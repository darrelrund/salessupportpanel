import { prisma } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth";

const include = {
  requestedBy: { select: { name: true } },
  assignedTo: { select: { name: true } },
  quotation: { select: { id: true, number: true, status: true } },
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
  const rfq = await prisma.quotationRequest.findUnique({ where: { id }, include });
  if (!rfq) return null;
  if (user.role === "SALES" && rfq.requestedById !== user.id) return null;
  const auditLogs = await prisma.auditLog.findMany({
    where: { entityType: "QuotationRequest", entityId: rfq.id },
    include: { actor: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });
  return { ...rfq, auditLogs };
}
