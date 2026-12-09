import type { ApprovalAction, Document, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { ROLE_LABELS } from "@/lib/roles";
import { ApprovalError, normalizeNote, transition, type Actor, type TransitionResult } from "./engine";

/**
 * Hook per jenis dokumen yang berjalan di transaksi yang sama, SETELAH hak & catatan dicek engine dan SEBELUM status
 * diubah. Dipakai formulir untuk bagian yang diisi approver di langkahnya (wajib lengkap saat Setujui).
 * Boleh melempar UserFacingError untuk membatalkan aksi. Tidak bisa mengubah status / jalur.
 */
export type ApprovalPrepare = (
  doc: Document,
  result: TransitionResult,
  action: ApprovalAction,
) => { data?: Prisma.InputJsonValue; audit?: { action: string; note: string; metadata?: Record<string, unknown> } } | void;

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
  prepare?: ApprovalPrepare,
) {
  return prisma.$transaction(async (tx) => {
    const doc = await tx.document.findUnique({ where: { id: documentId } });
    if (!doc) throw new ApprovalError("Dokumen tidak ditemukan.");

    const result = transition(doc, action, actor, note);
    const cleanNote = normalizeNote(note);
    const extra = prepare?.(doc, result, action) ?? undefined;

    const updated = await tx.document.updateMany({
      where: { id: doc.id, status: doc.status, currentStep: doc.currentStep },
      data: {
        status: result.status,
        currentStep: result.currentStep,
        currentRole: result.currentRole,
        // Waktu mulai step berikutnya untuk SLA; kosong bila tidak lagi dalam review.
        currentStepSince: result.status === "IN_REVIEW" ? new Date() : null,
        approvedAt: result.status === "APPROVED" ? new Date() : null,
        ...(extra?.data !== undefined ? { data: extra.data } : {}),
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
        signFor: result.signFor,
      },
    });
    if (extra?.audit) {
      await writeAudit(tx, {
        actorId: actor.id,
        action: extra.audit.action,
        entityType: "Document",
        entityId: doc.id,
        fromStatus: doc.status,
        toStatus: doc.status,
        note: extra.audit.note,
        metadata: { number: doc.number, step: result.actedStep, ...extra.audit.metadata } as Prisma.InputJsonValue,
      });
    }
    const signForNote = result.signFor ? `Sign-for ${ROLE_LABELS[result.requiredRole]}` : null;
    await writeAudit(tx, {
      actorId: actor.id,
      action: `DOCUMENT_${action}`,
      entityType: "Document",
      entityId: doc.id,
      fromStatus: doc.status,
      toStatus: result.status,
      note: signForNote ? [signForNote, cleanNote].filter(Boolean).join(" · ") : cleanNote,
      metadata: { number: doc.number, step: result.actedStep, ...(result.signFor ? { signFor: result.requiredRole, actorRole: actor.role } : {}) },
    });

    return result;
  });
}
