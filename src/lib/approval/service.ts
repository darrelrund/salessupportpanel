import type { ApprovalAction } from "@prisma/client";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { ApprovalError, normalizeNote, transition, type Actor } from "./engine";

/**
 * Menjalankan aksi approval dan mencatatnya ke riwayat approval + audit log dalam satu transaksi.
 * Update memakai kondisi status & step lama (optimistic lock), jadi dua approver yang menekan
 * tombol bersamaan tidak bisa sama-sama berhasil.
 */
export async function actOnDocument(
  documentId: string,
  action: ApprovalAction,
  actor: Actor,
  note?: string | null,
) {
  return prisma.$transaction(async (tx) => {
    const doc = await tx.document.findUnique({ where: { id: documentId } });
    if (!doc) throw new ApprovalError("Dokumen tidak ditemukan.");

    const result = transition(doc, action, actor, note);
    const cleanNote = normalizeNote(note);

    const updated = await tx.document.updateMany({
      where: { id: doc.id, status: doc.status, currentStep: doc.currentStep },
      data: {
        status: result.status,
        currentStep: result.currentStep,
        currentRole: result.currentRole,
        // Waktu mulai step berikutnya untuk SLA; kosong bila tidak lagi dalam review.
        currentStepSince: result.status === "IN_REVIEW" ? new Date() : null,
        approvedAt: result.status === "APPROVED" ? new Date() : null,
      },
    });
    if (updated.count !== 1) {
      throw new ApprovalError("Dokumen sudah diproses oleh orang lain. Muat ulang halaman.");
    }

    await tx.approvalRecord.create({
      data: {
        documentId: doc.id,
        stepIndex: result.actedStep,
        requiredRole: result.requiredRole,
        action,
        note: cleanNote,
        actedById: actor.id,
      },
    });
    await writeAudit(tx, {
      actorId: actor.id,
      action: `DOCUMENT_${action}`,
      entityType: "Document",
      entityId: doc.id,
      fromStatus: doc.status,
      toStatus: result.status,
      note: cleanNote,
      metadata: { number: doc.number, step: result.actedStep },
    });

    return result;
  });
}
