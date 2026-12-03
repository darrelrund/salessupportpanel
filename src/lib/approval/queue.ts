import { prisma } from "@/lib/db";
import type { Actor } from "./engine";

/**
 * Antrean tugas pengguna:
 * - dokumen IN_REVIEW yang sedang menunggu peran pengguna (kecuali dokumen miliknya sendiri), dan
 * - dokumen milik pengguna yang masih DRAFT atau dikembalikan (RETURNED) untuk direvisi.
 */
export async function getTaskQueue(actor: Actor) {
  return prisma.document.findMany({
    where: {
      OR: [
        { createdById: actor.id, status: { in: ["DRAFT", "RETURNED"] } },
        { status: "IN_REVIEW", currentRole: actor.role, createdById: { not: actor.id } },
      ],
    },
    include: { createdBy: { select: { name: true } } },
    orderBy: { updatedAt: "asc" },
  });
}
