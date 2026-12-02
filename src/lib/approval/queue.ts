import type { DocumentType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { Actor } from "./engine";
import { APPROVAL_FLOWS, stepIndexesForRole } from "./flows";

/**
 * Antrean tugas pengguna:
 * - dokumen IN_REVIEW yang step aktifnya ditangani peran pengguna (kecuali dokumen miliknya sendiri), dan
 * - dokumen milik pengguna yang masih DRAFT atau dikembalikan (RETURNED) untuk direvisi.
 */
export async function getTaskQueue(actor: Actor) {
  const reviewFilters: Prisma.DocumentWhereInput[] = (
    Object.keys(APPROVAL_FLOWS) as DocumentType[]
  ).flatMap((type) => {
    const steps = stepIndexesForRole(type, actor.role);
    return steps.length > 0 ? [{ type, currentStep: { in: steps } }] : [];
  });

  const or: Prisma.DocumentWhereInput[] = [
    { createdById: actor.id, status: { in: ["DRAFT", "RETURNED"] } },
  ];
  if (reviewFilters.length > 0) {
    or.push({ status: "IN_REVIEW", createdById: { not: actor.id }, OR: reviewFilters });
  }

  return prisma.document.findMany({
    where: { OR: or },
    include: { createdBy: { select: { name: true } } },
    orderBy: { updatedAt: "asc" },
  });
}
