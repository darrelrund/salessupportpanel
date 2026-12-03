import type { Document, Prisma, Role } from "@prisma/client";
import { prisma, type Tx } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { nextDocumentNumber } from "@/lib/numbering";
import { ApprovalError, isEditableBy, normalizeNote, submit, type Actor } from "@/lib/approval/engine";
import { UserFacingError } from "@/lib/errors";
import { canDoFollowup, followupConfig, type FollowupStep } from "./registry";

/**
 * Bagian generik pengajuan dokumen: validasi engine, nomor (sekali, tidak pernah di-reuse), status, audit.
 * Jalur (`chain`) dan isi (`data`) dihitung oleh modul dokumennya sebelum memanggil fungsi ini.
 */
export async function submitDocumentTx(
  tx: Tx,
  doc: Document,
  actor: Actor,
  chain: Role[],
  patch: { title: string; data: Prisma.InputJsonValue; auditMeta?: Record<string, unknown> },
): Promise<string> {
  const next = submit(doc, actor, chain);
  const number = doc.number ?? (await nextDocumentNumber(tx, doc.type));
  const now = new Date();

  const updated = await tx.document.updateMany({
    where: { id: doc.id, status: doc.status },
    data: {
      ...next,
      number,
      title: patch.title,
      data: patch.data,
      submittedAt: now,
      currentStepSince: now,
      approvedAt: null,
    },
  });
  if (updated.count !== 1) throw new ApprovalError("Dokumen sudah berubah status. Muat ulang halaman.");

  await writeAudit(tx, {
    actorId: actor.id,
    action: doc.status === "RETURNED" ? "DOCUMENT_RESUBMITTED" : "DOCUMENT_SUBMITTED",
    entityType: "Document",
    entityId: doc.id,
    fromStatus: doc.status,
    toStatus: next.status,
    metadata: { number, chain: next.chain, ...patch.auditMeta } as Prisma.InputJsonValue,
  });
  return number;
}

/**
 * Langkah manual setelah approval (Kirim / Arsip). Hanya personel yang berwenang, satu kali, tercatat di audit log.
 */
export async function completeFollowup(actor: Actor, documentId: string, step: FollowupStep, rawNote?: string | null) {
  const note = normalizeNote(rawNote);
  return prisma.$transaction(async (tx) => {
    const doc = await tx.document.findUnique({ where: { id: documentId } });
    if (!doc) throw new UserFacingError("Dokumen tidak ditemukan.");
    if (!canDoFollowup(doc, actor, step)) {
      throw new UserFacingError("Langkah ini tidak bisa dilakukan oleh Anda, atau sudah dikerjakan.");
    }
    const now = new Date();
    const updated =
      step === "SEND"
        ? await tx.document.updateMany({
            where: { id: doc.id, status: "APPROVED", sentAt: null },
            data: { sentAt: now, sentById: actor.id, sendNote: note },
          })
        : await tx.document.updateMany({
            where: { id: doc.id, status: "APPROVED", archivedAt: null },
            data: { archivedAt: now, archivedById: actor.id },
          });
    if (updated.count !== 1) throw new UserFacingError("Dokumen sudah diproses oleh orang lain. Muat ulang halaman.");

    await writeAudit(tx, {
      actorId: actor.id,
      action: step === "SEND" ? "DOCUMENT_SENT" : "DOCUMENT_ARCHIVED",
      entityType: "Document",
      entityId: doc.id,
      fromStatus: doc.status,
      toStatus: doc.status,
      note,
      metadata: { step: followupConfig(doc.type, step).done },
    });
  });
}

/** Buat draft dokumen generik (pemanggil sudah memvalidasi isi & peran pembuat). */
export async function createDraftDocument(
  actor: Actor,
  type: Document["type"],
  title: string,
  data: Prisma.InputJsonValue,
  auditMeta?: Record<string, unknown>,
) {
  return prisma.$transaction(async (tx) => {
    const doc = await tx.document.create({ data: { type, title, data, createdById: actor.id } });
    await writeAudit(tx, {
      actorId: actor.id,
      action: "DOCUMENT_CREATED",
      entityType: "Document",
      entityId: doc.id,
      toStatus: doc.status,
      metadata: auditMeta as Prisma.InputJsonValue | undefined,
    });
    return doc;
  });
}

/** Ubah draft / dokumen yang dikembalikan, hanya oleh pembuatnya. */
export async function updateDraftDocument(
  actor: Actor,
  documentId: string,
  type: Document["type"],
  title: string,
  data: Prisma.InputJsonValue,
) {
  return prisma.$transaction(async (tx) => {
    const doc = await tx.document.findUnique({ where: { id: documentId } });
    if (!doc || doc.type !== type) throw new UserFacingError("Dokumen tidak ditemukan.");
    if (!isEditableBy(doc, actor)) throw new UserFacingError("Dokumen ini tidak dapat diubah.");
    const updated = await tx.document.updateMany({ where: { id: doc.id, status: doc.status }, data: { title, data } });
    if (updated.count !== 1) throw new UserFacingError("Dokumen sudah berubah status. Muat ulang halaman.");
    await writeAudit(tx, {
      actorId: actor.id,
      action: "DOCUMENT_UPDATED",
      entityType: "Document",
      entityId: doc.id,
      fromStatus: doc.status,
      toStatus: doc.status,
    });
  });
}

/** Ambil dokumen untuk diajukan: hanya jenis yang benar. */
export async function loadDocumentOfType(documentId: string, type: Document["type"]) {
  const doc = await prisma.document.findUnique({ where: { id: documentId } });
  if (!doc || doc.type !== type) throw new UserFacingError("Dokumen tidak ditemukan.");
  return doc;
}
