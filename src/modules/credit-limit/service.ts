import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getOdooAdapter, type OdooAdapter } from "@/lib/odoo";
import type { Actor } from "@/lib/approval/engine";
import { createDraftDocument, loadDocumentOfType, submitDocumentTx, updateDraftDocument } from "@/lib/documents/service";
import { UserFacingError } from "@/lib/errors";
import { creditLimitDataSchema, creditLimitInputSchema, type CreditLimitData } from "./schema";
import { CREDIT_LIMIT_CHAIN, effectiveCreditLimit, orderStats } from "./rules";

export async function buildCreditLimitData(rawInput: unknown, odoo: OdooAdapter = getOdooAdapter()): Promise<CreditLimitData> {
  const parsed = creditLimitInputSchema.safeParse(rawInput);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Data pengajuan tidak valid.");
  const input = parsed.data;
  const customer = await odoo.getCustomer(input.customerId);
  if (!customer) throw new UserFacingError("Customer tidak ditemukan di Odoo.");

  let sourcePurchaseOrderNumber: string | null = null;
  if (input.sourcePurchaseOrderId) {
    const po = await prisma.document.findUnique({ where: { id: input.sourcePurchaseOrderId } });
    if (!po || po.type !== "PURCHASE_ORDER") throw new UserFacingError("PO sumber tidak ditemukan.");
    sourcePurchaseOrderNumber = po.number;
  }
  const current = await currentLimitFor(customer.id, customer.creditLimit);
  return creditLimitDataSchema.parse({
    ...input,
    customer: { id: customer.id, name: customer.name, city: customer.city },
    currentLimit: current.limit,
    outstanding: customer.outstanding,
    ...orderStats(await odoo.getOrderHistory(customer.id)),
    sourcePurchaseOrderNumber,
  });
}

/** Limit yang berlaku sekarang (Odoo, atau pengajuan terakhir yang disetujui di aplikasi). */
export async function currentLimitFor(customerId: string, odooLimit: number) {
  const approved = await prisma.document.findMany({
    where: { type: "CREDIT_LIMIT", status: "APPROVED", data: { path: ["customerId"], equals: customerId } },
    select: { data: true, approvedAt: true, updatedAt: true, number: true },
  });
  return effectiveCreditLimit(
    odooLimit,
    approved.map((d) => ({
      requestedLimit: creditLimitDataSchema.parse(d.data).requestedLimit,
      approvedAt: d.approvedAt ?? d.updatedAt,
      number: d.number,
    })),
  );
}

const titleOf = (d: CreditLimitData) => `Credit limit ${d.customer.name}`;

function assertCreator(actor: Actor) {
  if (actor.role !== "SALES") throw new UserFacingError("Pengajuan credit limit dibuat oleh Sales.");
}

export async function createCreditLimitDraft(actor: Actor, rawInput: unknown) {
  assertCreator(actor);
  const data = await buildCreditLimitData(rawInput);
  return createDraftDocument(actor, "CREDIT_LIMIT", titleOf(data), data as Prisma.InputJsonValue);
}

export async function updateCreditLimitDraft(actor: Actor, documentId: string, rawInput: unknown) {
  const data = await buildCreditLimitData(rawInput);
  return updateDraftDocument(actor, documentId, "CREDIT_LIMIT", titleOf(data), data as Prisma.InputJsonValue);
}

export async function submitCreditLimit(actor: Actor, documentId: string) {
  const existing = await loadDocumentOfType(documentId, "CREDIT_LIMIT");
  // Snapshot limit, piutang, dan riwayat order diperbarui saat diajukan.
  const data = await buildCreditLimitData(existing.data);
  return prisma.$transaction(async (tx) => {
    const doc = await loadDocumentOfTypeTx(tx, documentId);
    return submitDocumentTx(tx, doc, actor, [...CREDIT_LIMIT_CHAIN], {
      title: titleOf(data),
      data: data as Prisma.InputJsonValue,
      auditMeta: { requestedLimit: data.requestedLimit, currentLimit: data.currentLimit },
    });
  });
}

async function loadDocumentOfTypeTx(tx: Prisma.TransactionClient, id: string) {
  const doc = await tx.document.findUnique({ where: { id } });
  if (!doc) throw new UserFacingError("Dokumen tidak ditemukan.");
  return doc;
}

export function parseCreditLimitData(json: Prisma.JsonValue): CreditLimitData {
  return creditLimitDataSchema.parse(json);
}
