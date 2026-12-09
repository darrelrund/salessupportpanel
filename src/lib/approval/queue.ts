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

/**
 * Dokumen yang BOLEH di-sign-for pengguna (mis. Leader SS untuk Quotation rutin yang menunggu Leader Bisnis).
 * Ditampilkan terpisah di Antrean tugas dan tidak dihitung sebagai tugas / SLA pengguna, karena tugas
 * utamanya tetap milik peran yang dituju.
 */
export async function getSignForQueue(actor: Actor) {
  if (actor.role !== "LEADER_SS") return [];
  return prisma.document.findMany({
    where: {
      type: "QUOTATION",
      status: "IN_REVIEW",
      currentRole: "LEADER_BISNIS",
      chain: { equals: ["LEADER_BISNIS"] },
      createdById: { not: actor.id },
    },
    include: { createdBy: { select: { name: true } } },
    orderBy: { currentStepSince: "asc" },
  });
}
