import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { nextDocumentNumber } from "@/lib/numbering";
import { getOdooAdapter, type OdooAdapter } from "@/lib/odoo";
import { isEditableBy, submit, type Actor } from "@/lib/approval/engine";
import { UserFacingError } from "@/lib/errors";
import { quotationDataSchema, quotationInputSchema, type QuotationData } from "./schema";
import { countRepeatOrders, isTopAllowed, REPEAT_ORDER_THRESHOLD, TOP_LABELS } from "./top";

export class QuotationError extends UserFacingError {
  constructor(message: string) {
    super(message);
    this.name = "QuotationError";
  }
}

/**
 * Validasi input + ambil data terbaru dari Odoo + cek aturan TOP di server.
 * Dipanggil saat simpan draft DAN saat submit (riwayat order bisa berubah).
 */
export async function buildQuotationData(
  rawInput: unknown,
  odoo: OdooAdapter = getOdooAdapter(),
): Promise<QuotationData> {
  const parsed = quotationInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new QuotationError(parsed.error.issues[0]?.message ?? "Data SPH tidak valid.");
  }
  const input = parsed.data;

  const customer = await odoo.getCustomer(input.customerId);
  if (!customer) throw new QuotationError("Customer tidak ditemukan di Odoo.");

  const repeatOrderCount = countRepeatOrders(await odoo.getOrderHistory(customer.id));
  if (!isTopAllowed(input.top, repeatOrderCount)) {
    throw new QuotationError(
      `${TOP_LABELS[input.top]} tidak diizinkan: customer baru wajib CBD, TOP kredit baru boleh setelah ` +
        `${REPEAT_ORDER_THRESHOLD} repeat order (customer ini: ${repeatOrderCount}).`,
    );
  }

  const lines = await Promise.all(
    input.items.map(async (item) => {
      const product = await odoo.getProduct(item.productId);
      if (!product) throw new QuotationError(`Produk ${item.productId} tidak ditemukan di Odoo.`);
      return {
        productId: product.id,
        code: product.code,
        name: product.name,
        uom: product.uom,
        qty: item.qty,
        unitPrice: item.unitPrice,
        subtotal: Math.round(item.qty * item.unitPrice),
      };
    }),
  );

  return quotationDataSchema.parse({
    ...input,
    customer,
    lines,
    repeatOrderCount,
    total: lines.reduce((sum, l) => sum + l.subtotal, 0),
  });
}

function titleOf(data: QuotationData) {
  return `SPH ${data.customer.name}`;
}

export async function createQuotationDraft(actor: Actor, rawInput: unknown) {
  if (actor.role !== "SALES") throw new QuotationError("Hanya Sales yang dapat membuat SPH.");
  const data = await buildQuotationData(rawInput);
  return prisma.$transaction(async (tx) => {
    const doc = await tx.document.create({
      data: {
        type: "SPH",
        title: titleOf(data),
        data: data as Prisma.InputJsonValue,
        createdById: actor.id,
      },
    });
    await writeAudit(tx, {
      actorId: actor.id,
      action: "DOCUMENT_CREATED",
      entityType: "Document",
      entityId: doc.id,
      toStatus: doc.status,
    });
    return doc;
  });
}

export async function updateQuotationDraft(actor: Actor, documentId: string, rawInput: unknown) {
  const data = await buildQuotationData(rawInput);
  return prisma.$transaction(async (tx) => {
    const doc = await tx.document.findUnique({ where: { id: documentId } });
    if (!doc || doc.type !== "SPH") throw new QuotationError("SPH tidak ditemukan.");
    if (!isEditableBy(doc, actor)) throw new QuotationError("SPH ini tidak dapat diubah.");

    const updated = await tx.document.updateMany({
      where: { id: doc.id, status: doc.status },
      data: { title: titleOf(data), data: data as Prisma.InputJsonValue },
    });
    if (updated.count !== 1) throw new QuotationError("SPH sudah berubah status. Muat ulang halaman.");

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

/** Ajukan SPH ke alur approval. Nomor diberikan saat pengajuan pertama dan tidak berubah setelahnya. */
export async function submitQuotation(actor: Actor, documentId: string) {
  const existing = await prisma.document.findUnique({ where: { id: documentId } });
  if (!existing || existing.type !== "SPH") throw new QuotationError("SPH tidak ditemukan.");

  // Validasi ulang dengan data Odoo terbaru (termasuk aturan TOP).
  const data = await buildQuotationData(existing.data);

  return prisma.$transaction(async (tx) => {
    const doc = await tx.document.findUnique({ where: { id: documentId } });
    if (!doc) throw new QuotationError("SPH tidak ditemukan.");
    const next = submit(doc, actor);
    const number = doc.number ?? (await nextDocumentNumber(tx, "SPH"));

    const updated = await tx.document.updateMany({
      where: { id: doc.id, status: doc.status },
      data: {
        ...next,
        number,
        title: titleOf(data),
        data: data as Prisma.InputJsonValue,
        submittedAt: new Date(),
      },
    });
    if (updated.count !== 1) throw new QuotationError("SPH sudah berubah status. Muat ulang halaman.");

    await writeAudit(tx, {
      actorId: actor.id,
      action: doc.status === "RETURNED" ? "DOCUMENT_RESUBMITTED" : "DOCUMENT_SUBMITTED",
      entityType: "Document",
      entityId: doc.id,
      fromStatus: doc.status,
      toStatus: next.status,
      metadata: { number },
    });
    return number;
  });
}

export function parseQuotationData(json: Prisma.JsonValue): QuotationData {
  return quotationDataSchema.parse(json);
}
