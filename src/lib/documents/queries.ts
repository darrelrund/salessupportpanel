import type { DocumentType } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth";

/** Draft hanya terlihat oleh pembuatnya. Dokumen yang sudah diajukan terlihat oleh semua peran. */
export function visibilityFilter(user: CurrentUser) {
  return { OR: [{ status: { not: "DRAFT" as const } }, { createdById: user.id }] };
}

export async function listDocuments(user: CurrentUser, type: DocumentType) {
  return prisma.document.findMany({
    where: { type, ...visibilityFilter(user) },
    include: { createdBy: { select: { name: true, role: true } } },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
}

/** Dokumen + riwayat approval + audit log, sesuai aturan visibilitas. */
export async function getDocumentForViewer(user: CurrentUser, id: string, type: DocumentType) {
  const doc = await prisma.document.findFirst({
    where: { id, type, ...visibilityFilter(user) },
    include: {
      createdBy: { select: { name: true, role: true } },
      sentBy: { select: { name: true } },
      archivedBy: { select: { name: true } },
      approvals: { include: { actedBy: { select: { name: true } } }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!doc) return null;
  const auditLogs = await prisma.auditLog.findMany({
    where: { entityType: "Document", entityId: doc.id },
    include: { actor: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });
  return { ...doc, auditLogs };
}

export type ViewerDocument = NonNullable<Awaited<ReturnType<typeof getDocumentForViewer>>>;
