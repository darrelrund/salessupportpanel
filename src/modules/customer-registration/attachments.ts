import type { AttachmentKind } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth";
import { isEditableBy, type Actor } from "@/lib/approval/engine";
import { writeAudit } from "@/lib/audit";
import { visibilityFilter } from "@/lib/documents/queries";
import { UserFacingError } from "@/lib/errors";
import { ATTACHMENT_FORMATS_LABEL, ATTACHMENT_MAX_BYTES, ATTACHMENT_MAX_LABEL, isLegalDocKind, safeFilename, sniffMime } from "./attachment-rules";
import { LEGAL_DOC_LABELS } from "./ocr";

export type AttachmentMeta = { id: string; kind: AttachmentKind; filename: string; mimeType: string; size: number; createdAt: Date };

const META_SELECT = { id: true, kind: true, filename: true, mimeType: true, size: true, createdAt: true } as const;

async function editableRegistration(actor: Actor, documentId: string) {
  const doc = await prisma.document.findUnique({ where: { id: documentId } });
  if (!doc || doc.type !== "CUSTOMER_REGISTRATION") throw new UserFacingError("Dokumen tidak ditemukan.");
  if (!isEditableBy(doc, actor)) throw new UserFacingError("Lampiran hanya bisa diubah pembuatnya selama draf / dikembalikan.");
  return doc;
}

/** Simpan (atau ganti) lampiran satu jenis dokumen legal. Jenis file dicek dari isinya. */
export async function saveRegistrationAttachment(
  actor: Actor,
  documentId: string,
  kind: unknown,
  file: { name: string; bytes: Uint8Array },
): Promise<AttachmentMeta> {
  if (!isLegalDocKind(kind)) throw new UserFacingError("Jenis dokumen tidak dikenal.");
  if (file.bytes.length === 0) throw new UserFacingError("File kosong.");
  if (file.bytes.length > ATTACHMENT_MAX_BYTES) throw new UserFacingError(`Ukuran file maksimal ${ATTACHMENT_MAX_LABEL}.`);
  const mimeType = sniffMime(file.bytes);
  if (!mimeType) throw new UserFacingError(`File harus ${ATTACHMENT_FORMATS_LABEL}.`);
  const doc = await editableRegistration(actor, documentId);
  const filename = safeFilename(file.name);

  return prisma.$transaction(async (tx) => {
    const previous = await tx.attachment.findUnique({ where: { documentId_kind: { documentId, kind } }, select: { filename: true } });
    const saved = await tx.attachment.upsert({
      where: { documentId_kind: { documentId, kind } },
      create: { documentId, kind, filename, mimeType, size: file.bytes.length, data: Buffer.from(file.bytes), uploadedById: actor.id },
      update: { filename, mimeType, size: file.bytes.length, data: Buffer.from(file.bytes), uploadedById: actor.id, createdAt: new Date() },
      select: META_SELECT,
    });
    await writeAudit(tx, {
      actorId: actor.id,
      action: previous ? "ATTACHMENT_REPLACED" : "ATTACHMENT_ADDED",
      entityType: "Document",
      entityId: doc.id,
      fromStatus: doc.status,
      toStatus: doc.status,
      note: `${LEGAL_DOC_LABELS[kind]}: ${filename}`,
      metadata: { attachmentId: saved.id, kind, size: saved.size },
    });
    return saved;
  });
}

export async function removeRegistrationAttachment(actor: Actor, attachmentId: string): Promise<void> {
  const att = await prisma.attachment.findUnique({ where: { id: attachmentId }, select: { id: true, documentId: true, kind: true, filename: true } });
  if (!att) throw new UserFacingError("Lampiran tidak ditemukan.");
  const doc = await editableRegistration(actor, att.documentId);
  await prisma.$transaction(async (tx) => {
    await tx.attachment.delete({ where: { id: att.id } });
    await writeAudit(tx, {
      actorId: actor.id,
      action: "ATTACHMENT_REMOVED",
      entityType: "Document",
      entityId: doc.id,
      fromStatus: doc.status,
      toStatus: doc.status,
      note: `${LEGAL_DOC_LABELS[att.kind]}: ${att.filename}`,
      metadata: { kind: att.kind },
    });
  });
}

/** Metadata lampiran (tanpa isi file). Pemanggil sudah mengecek visibilitas dokumennya. */
export async function listRegistrationAttachments(documentId: string): Promise<AttachmentMeta[]> {
  return prisma.attachment.findMany({ where: { documentId }, select: META_SELECT, orderBy: { kind: "asc" } });
}

/** Isi file lampiran, hanya bila dokumennya terlihat oleh pengguna (draf hanya oleh pembuatnya). */
export async function getAttachmentForViewer(user: CurrentUser, attachmentId: string) {
  return prisma.attachment.findFirst({
    where: { id: attachmentId, document: { type: "CUSTOMER_REGISTRATION", ...visibilityFilter(user) } },
    select: { filename: true, mimeType: true, data: true },
  });
}
