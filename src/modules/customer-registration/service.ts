import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { Actor } from "@/lib/approval/engine";
import { writeAudit } from "@/lib/audit";
import { canRegisterFromRfq } from "@/modules/rfq/rules";
import { createDraftDocument, loadDocumentOfType, submitDocumentTx, updateDraftDocument } from "@/lib/documents/service";
import { UserFacingError } from "@/lib/errors";
import { registrationDataSchema, registrationInputSchema, type RegistrationData } from "./schema";
import { REGISTRATION_CHAIN, registrationGaps } from "./rules";

function build(rawInput: unknown): RegistrationData {
  const parsed = registrationInputSchema.safeParse(rawInput);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Data pendaftaran tidak valid.");
  return parsed.data;
}

const titleOf = (d: RegistrationData) => `Pendaftaran ${d.companyName}`;

/**
 * Buat draf pendaftaran. Bila dari RFQ customer baru (`rfqId`), RFQ harus ditangani SSS ini dan belum punya
 * pendaftaran; keduanya ditautkan dalam transaksi yang sama (Sales melihat status pendaftaran di RFQ-nya).
 */
export async function createRegistrationDraft(actor: Actor, rawInput: unknown, rfqId?: string | null) {
  if (actor.role !== "SSS") throw new UserFacingError("Pendaftaran customer diisi oleh SSS.");
  const data = build(rawInput);
  if (!rfqId) return createDraftDocument(actor, "CUSTOMER_REGISTRATION", titleOf(data), data as Prisma.InputJsonValue);
  return prisma.$transaction(async (tx) => {
    const rfq = await tx.quotationRequest.findUnique({ where: { id: rfqId } });
    if (!rfq) throw new UserFacingError("RFQ tidak ditemukan.");
    if (!canRegisterFromRfq(rfq, actor)) throw new UserFacingError("RFQ ini bukan customer baru yang Anda tangani, atau sudah punya pendaftaran.");
    const doc = await tx.document.create({
      data: { type: "CUSTOMER_REGISTRATION", title: titleOf(data), data: data as Prisma.InputJsonValue, createdById: actor.id },
    });
    await writeAudit(tx, {
      actorId: actor.id,
      action: "DOCUMENT_CREATED",
      entityType: "Document",
      entityId: doc.id,
      toStatus: doc.status,
      metadata: { rfqId },
    });
    const linked = await tx.quotationRequest.updateMany({ where: { id: rfqId, registrationId: null }, data: { registrationId: doc.id } });
    if (linked.count !== 1) throw new UserFacingError("RFQ ini sudah punya pendaftaran. Muat ulang halaman.");
    await writeAudit(tx, {
      actorId: actor.id,
      action: "RFQ_REGISTRATION_CREATED",
      entityType: "QuotationRequest",
      entityId: rfqId,
      fromStatus: rfq.status,
      toStatus: rfq.status,
      note: `Draf Pendaftaran Customer dibuat untuk ${data.companyName}`,
      metadata: { number: rfq.number, registrationId: doc.id },
    });
    return doc;
  });
}

export async function updateRegistrationDraft(actor: Actor, documentId: string, rawInput: unknown) {
  const data = build(rawInput);
  return updateDraftDocument(actor, documentId, "CUSTOMER_REGISTRATION", titleOf(data), data as Prisma.InputJsonValue);
}

export async function submitRegistration(actor: Actor, documentId: string) {
  const existing = await loadDocumentOfType(documentId, "CUSTOMER_REGISTRATION");
  const data = build(existing.data);
  const gaps = registrationGaps(data);
  if (gaps.length > 0) throw new UserFacingError(`Belum lengkap: ${gaps.join("; ")}.`);
  return prisma.$transaction(async (tx) => {
    const doc = await tx.document.findUnique({ where: { id: documentId } });
    if (!doc) throw new UserFacingError("Dokumen tidak ditemukan.");
    const files = await tx.attachment.findMany({ where: { documentId }, select: { kind: true, filename: true }, orderBy: { kind: "asc" } });
    return submitDocumentTx(tx, doc, actor, [...REGISTRATION_CHAIN], {
      title: titleOf(data),
      data: data as Prisma.InputJsonValue,
      auditMeta: {
        attachments: files.map((f) => `${f.kind}: ${f.filename}`),
        ocrFieldCount: data.ocrFields.length,
        ocrSources: data.ocrSources,
        ocrVerified: data.ocrVerified,
      },
    });
  });
}

export function parseRegistrationData(json: Prisma.JsonValue): RegistrationData {
  return registrationDataSchema.parse(json);
}
