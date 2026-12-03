import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { Actor } from "@/lib/approval/engine";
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

export async function createRegistrationDraft(actor: Actor, rawInput: unknown) {
  if (actor.role !== "SSS") throw new UserFacingError("Pendaftaran customer diisi oleh SSS.");
  const data = build(rawInput);
  return createDraftDocument(actor, "CUSTOMER_REGISTRATION", titleOf(data), data as Prisma.InputJsonValue);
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
    return submitDocumentTx(tx, doc, actor, [...REGISTRATION_CHAIN], {
      title: titleOf(data),
      data: data as Prisma.InputJsonValue,
    });
  });
}

export function parseRegistrationData(json: Prisma.JsonValue): RegistrationData {
  return registrationDataSchema.parse(json);
}
