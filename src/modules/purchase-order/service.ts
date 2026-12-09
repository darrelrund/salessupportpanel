import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getOdooAdapter, type OdooAdapter } from "@/lib/odoo";
import { normalizeNote, type Actor } from "@/lib/approval/engine";
import { createDraftDocument, loadDocumentOfType, submitDocumentTx, updateDraftDocument } from "@/lib/documents/service";
import { UserFacingError } from "@/lib/errors";
import { parseQuotationData } from "@/modules/quotation/service";
import { currentLimitFor } from "@/modules/credit-limit/service";
import { purchaseOrderDataSchema, purchaseOrderInputSchema, type PurchaseOrderData } from "./schema";
import { PACKAGING_LABELS } from "@/modules/quotation/pricing";
import { comparePoToQuotation, creditCheck, hasMismatch, PURCHASE_ORDER_CHAIN } from "./rules";

/** Validasi + snapshot Quotation acuan + cek selisih & credit limit. Dihitung ulang saat simpan dan saat diajukan. */
export async function buildPurchaseOrderData(rawInput: unknown, odoo: OdooAdapter = getOdooAdapter()): Promise<PurchaseOrderData> {
  const parsed = purchaseOrderInputSchema.safeParse(rawInput);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Data PO tidak valid.");
  const input = parsed.data;

  const customer = await odoo.getCustomer(input.customerId);
  if (!customer) throw new UserFacingError("Customer tidak ditemukan di Odoo.");

  const qDoc = await prisma.document.findUnique({ where: { id: input.quotationId } });
  if (!qDoc || qDoc.type !== "QUOTATION" || qDoc.status !== "APPROVED") {
    throw new UserFacingError("Quotation acuan harus Quotation yang sudah disetujui.");
  }
  const q = parseQuotationData(qDoc.data);
  if (q.customerId !== customer.id) throw new UserFacingError("Quotation acuan milik customer lain.");

  const lines = await Promise.all(
    input.items.map(async (item) => {
      const p = await odoo.getProduct(item.productId);
      if (!p) throw new UserFacingError(`Produk ${item.productId} tidak ditemukan di Odoo.`);
      return {
        productId: p.id,
        code: p.code,
        name: p.name,
        packaging: item.packaging,
        uom: PACKAGING_LABELS[item.packaging],
        qty: item.qty,
        unitPrice: item.unitPrice,
        subtotal: Math.round(item.qty * item.unitPrice),
      };
    }),
  );
  const total = lines.reduce((s, l) => s + l.subtotal, 0);

  const issues = comparePoToQuotation(
    { items: lines, top: input.top, poDate: input.poDate },
    { lines: q.lines, top: q.top, validityDays: q.validityDays, approvedAt: qDoc.approvedAt },
  );
  const limit = await currentLimitFor(customer.id, customer.creditLimit);
  const credit = creditCheck({ top: input.top, limit: limit.limit, outstanding: customer.outstanding, poTotal: total });

  return purchaseOrderDataSchema.parse({
    ...input,
    customer: { id: customer.id, name: customer.name, city: customer.city },
    quotation: {
      id: qDoc.id,
      number: qDoc.number,
      top: q.top,
      validityDays: q.validityDays,
      approvedAt: qDoc.approvedAt?.toISOString() ?? null,
    },
    lines,
    total,
    issues,
    credit: { ...credit, source: limit.source, sourceNumber: limit.number ?? null },
  });
}

const titleOf = (d: PurchaseOrderData) => `PO ${d.customerPoNumber} · ${d.customer.name}`;

export async function createPurchaseOrderDraft(actor: Actor, rawInput: unknown) {
  if (actor.role !== "SSS") throw new UserFacingError("Penerimaan PO dicatat oleh SSS.");
  const data = await buildPurchaseOrderData(rawInput);
  return createDraftDocument(actor, "PURCHASE_ORDER", titleOf(data), data as Prisma.InputJsonValue);
}

export async function updatePurchaseOrderDraft(actor: Actor, documentId: string, rawInput: unknown) {
  const data = await buildPurchaseOrderData(rawInput);
  return updateDraftDocument(actor, documentId, "PURCHASE_ORDER", titleOf(data), data as Prisma.InputJsonValue);
}

export async function submitPurchaseOrder(actor: Actor, documentId: string) {
  const existing = await loadDocumentOfType(documentId, "PURCHASE_ORDER");
  const data = await buildPurchaseOrderData(existing.data);
  if (hasMismatch(data.issues) && !normalizeNote(data.mismatchNote)) {
    throw new UserFacingError("PO berbeda dari Quotation. Jelaskan selisihnya (hasil koordinasi dengan customer) sebelum diajukan.");
  }
  return prisma.$transaction(async (tx) => {
    const doc = await tx.document.findUnique({ where: { id: documentId } });
    if (!doc) throw new UserFacingError("Dokumen tidak ditemukan.");
    return submitDocumentTx(tx, doc, actor, [...PURCHASE_ORDER_CHAIN], {
      title: titleOf(data),
      data: data as Prisma.InputJsonValue,
      auditMeta: { mismatches: data.issues.filter((i) => i.severity === "mismatch").length, overCreditLimit: data.credit.over },
    });
  });
}

export function parsePurchaseOrderData(json: Prisma.JsonValue): PurchaseOrderData {
  return purchaseOrderDataSchema.parse(json);
}

/** Quotation yang disetujui, untuk dipilih sebagai acuan PO (per customer). */
export async function listApprovedQuotationsForPo() {
  const docs = await prisma.document.findMany({
    where: { type: "QUOTATION", status: "APPROVED" },
    orderBy: { approvedAt: "desc" },
    take: 200,
  });
  return docs.map((d) => {
    const q = parseQuotationData(d.data);
    return {
      id: d.id,
      number: d.number,
      customerId: q.customerId,
      top: q.top,
      validityDays: q.validityDays,
      approvedAt: d.approvedAt?.toISOString() ?? null,
      total: q.total,
      lines: q.lines.map((l) => ({ productId: l.productId, packaging: l.packaging, uom: l.uom, name: l.name, qty: l.qty, netPrice: l.netPrice })),
    };
  });
}

export type ApprovedQuotationOption = Awaited<ReturnType<typeof listApprovedQuotationsForPo>>[number];
