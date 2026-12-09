import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { getOdooAdapter, type OdooAdapter } from "@/lib/odoo";
import { isEditableBy, type Actor } from "@/lib/approval/engine";
import { submitDocumentTx } from "@/lib/documents/service";
import { UserFacingError } from "@/lib/errors";
import { quotationDataSchema, quotationInputSchema, type QuotationData } from "./schema";
import { quotationChain, quotationGaps, specialReasons } from "./rules";
import { countRepeatOrders, isTopException } from "./top";
import { finalPrice, initialPrice, lineSubtotal, lineWeightKg, PACKAGING_LABELS, PACKAGING_LITERS } from "./pricing";
import { creditUsage, type EffectiveLimit } from "@/modules/credit-limit/rules";
import { currentLimitFor } from "@/modules/credit-limit/service";
import { estimateShipping } from "@/modules/shipping/calc";
import type { ShippingSnapshot } from "@/modules/shipping/schema";

export class QuotationError extends UserFacingError {
  constructor(message: string) {
    super(message);
    this.name = "QuotationError";
  }
}

/**
 * Validasi input + ambil data terbaru dari Odoo + hitung tanda TOP dan alasan Quotation khusus di server.
 * Dipanggil saat simpan draft DAN saat submit (riwayat order bisa berubah).
 */
export async function buildQuotationData(
  rawInput: unknown,
  odoo: OdooAdapter = getOdooAdapter(),
  /** Limit yang berlaku (aplikasi / Odoo). Bisa diganti di test supaya tanpa DB. */
  limitFor: (customerId: string, odooLimit: number) => Promise<EffectiveLimit> = currentLimitFor,
): Promise<QuotationData> {
  const parsed = quotationInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new QuotationError(parsed.error.issues[0]?.message ?? "Data Quotation tidak valid.");
  }
  const input = parsed.data;

  const customer = await odoo.getCustomer(input.customerId);
  if (!customer) throw new QuotationError("Customer tidak ditemukan di Odoo.");

  const repeatOrderCount = countRepeatOrders(await odoo.getOrderHistory(customer.id));

  const lines = await Promise.all(
    input.items.map(async (item) => {
      const product = await odoo.getProduct(item.productId);
      if (!product) throw new QuotationError(`Produk ${item.productId} tidak ditemukan di Odoo.`);
      if (!product.packagings.includes(item.packaging)) {
        throw new QuotationError(`${product.name} tidak tersedia dalam kemasan ${PACKAGING_LABELS[item.packaging]}.`);
      }
      // Harga dari database produk, bukan dari form: initial = PL per liter × isi kemasan.
      const unitPrice = initialPrice(product.pricePerLiter, item.packaging);
      const netPrice = finalPrice(unitPrice, item.discount);
      return {
        productId: product.id,
        code: product.code,
        name: product.name,
        family: product.family,
        variant: product.variant,
        packaging: item.packaging,
        liters: PACKAGING_LITERS[item.packaging],
        pricePerLiter: product.pricePerLiter,
        uom: PACKAGING_LABELS[item.packaging],
        qty: item.qty,
        unitPrice,
        discount: item.discount,
        netPrice,
        subtotal: lineSubtotal(netPrice, item.qty),
        weightKg: lineWeightKg(item.packaging, product.densityKgPerL, item.qty),
      };
    }),
  );
  const totalWeightKg = lines.reduce((sum, l) => sum + l.weightKg, 0);

  // Franco: estimasi ongkir dari tarif acuan (dicek ulang di server). FOB: tanpa ongkir.
  let delivery = input.delivery;
  let shipping: ShippingSnapshot | undefined;
  // FOB tidak memakai alamat kirim / tarif ongkir.
  if (delivery?.terms === "FOB") delivery = { ...delivery, city: "", address: "", province: "", postalCode: "", shippingRateId: undefined };
  if (delivery?.terms === "FRANCO" && delivery.shippingRateId) {
    const rate = await odoo.getShippingRate(delivery.shippingRateId);
    if (!rate) throw new QuotationError("Tarif pengiriman tidak ditemukan.");
    if (delivery.city && rate.destinationCity.toLowerCase() !== delivery.city.toLowerCase()) {
      throw new QuotationError("Tarif pengiriman tidak sesuai kota tujuan.");
    }
    const est = estimateShipping(rate, totalWeightKg);
    shipping = {
      rateId: rate.id,
      origin: rate.origin,
      destinationCity: rate.destinationCity,
      vehicle: rate.vehicle,
      carrier: rate.carrier,
      capacityKg: rate.capacityKg,
      weightKg: est.weightKg,
      trips: est.trips,
      cost: est.total,
      perKg: est.perKg,
    };
  }

  const total = lines.reduce((sum, l) => sum + l.subtotal, 0);
  const limit = await limitFor(customer.id, customer.creditLimit);
  const usage = creditUsage({ limit: limit.limit, outstanding: customer.outstanding, amount: total, top: input.top });

  return quotationDataSchema.parse({
    ...input,
    delivery,
    shipping,
    totalWeightKg,
    customer: { id: customer.id, name: customer.name, address: customer.address, city: customer.city, npwp: customer.npwp },
    lines,
    repeatOrderCount,
    topException: isTopException(input.top, repeatOrderCount),
    specialReasons: specialReasons(ruleInput(input)),
    credit: { ...usage, source: limit.source, sourceNumber: limit.number ?? null },
    total,
  });
}

function ruleInput(input: { validityDays: number; items: { discount: number }[]; specialTypes: string[] }) {
  return {
    validityDays: input.validityDays,
    discounts: input.items.map((i) => i.discount),
    specialTypes: input.specialTypes,
  };
}

/** Jalur approval Quotation berdasarkan isinya (rutin vs khusus). */
export function chainFor(data: QuotationData) {
  return quotationChain(ruleInput(data));
}

function titleOf(data: QuotationData) {
  return `Quotation ${data.customer.name}`;
}

/**
 * Buat draft Quotation. Bila dari RFQ (`rfqId`), RFQ harus sudah diterima oleh SSS ini dan
 * ditautkan ke Quotation dalam transaksi yang sama (status RFQ → QUOTED).
 */
export async function createQuotationDraft(actor: Actor, rawInput: unknown, rfqId?: string | null) {
  if (actor.role !== "SSS") throw new QuotationError("Quotation dibuat oleh Sales Support Specialist (SSS).");
  const data = await buildQuotationData(rawInput);
  return prisma.$transaction(async (tx) => {
    const doc = await tx.document.create({
      data: {
        type: "QUOTATION",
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
      metadata: rfqId ? { rfqId } : undefined,
    });
    if (rfqId) {
      const rfq = await tx.quotationRequest.findUnique({ where: { id: rfqId } });
      if (!rfq) throw new QuotationError("RFQ tidak ditemukan.");
      if (rfq.customerId !== data.customerId) throw new QuotationError("Customer Quotation harus sama dengan customer di RFQ.");
      const linked = await tx.quotationRequest.updateMany({
        where: { id: rfqId, status: "ACCEPTED", assignedToId: actor.id, quotationId: null },
        data: { status: "QUOTED", quotationId: doc.id },
      });
      if (linked.count !== 1) throw new QuotationError("RFQ ini belum Anda terima atau sudah dibuatkan Quotation.");
      await writeAudit(tx, {
        actorId: actor.id,
        action: "RFQ_QUOTED",
        entityType: "QuotationRequest",
        entityId: rfqId,
        fromStatus: "ACCEPTED",
        toStatus: "QUOTED",
        metadata: { number: rfq.number, quotationId: doc.id },
      });
    }
    return doc;
  });
}

export async function updateQuotationDraft(actor: Actor, documentId: string, rawInput: unknown) {
  const data = await buildQuotationData(rawInput);
  return prisma.$transaction(async (tx) => {
    const doc = await tx.document.findUnique({ where: { id: documentId } });
    if (!doc || doc.type !== "QUOTATION") throw new QuotationError("Quotation tidak ditemukan.");
    if (!isEditableBy(doc, actor)) throw new QuotationError("Quotation ini tidak dapat diubah.");

    const updated = await tx.document.updateMany({
      where: { id: doc.id, status: doc.status },
      data: { title: titleOf(data), data: data as Prisma.InputJsonValue },
    });
    if (updated.count !== 1) throw new QuotationError("Quotation sudah berubah status. Muat ulang halaman.");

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

/** Ajukan Quotation ke alur approval. Nomor diberikan saat pengajuan pertama dan tidak berubah setelahnya. */
export async function submitQuotation(actor: Actor, documentId: string) {
  const existing = await prisma.document.findUnique({ where: { id: documentId } });
  if (!existing || existing.type !== "QUOTATION") throw new QuotationError("Quotation tidak ditemukan.");

  // Validasi ulang dengan data Odoo terbaru (termasuk aturan TOP, harga, dan credit limit).
  const data = await buildQuotationData(existing.data);
  const gaps = quotationGaps(data);
  if (gaps.length > 0) throw new QuotationError(`Belum lengkap untuk diajukan: ${gaps.join(", ")}.`);

  return prisma.$transaction(async (tx) => {
    const doc = await tx.document.findUnique({ where: { id: documentId } });
    if (!doc) throw new QuotationError("Quotation tidak ditemukan.");
    return submitDocumentTx(tx, doc, actor, chainFor(data), {
      title: titleOf(data),
      data: data as Prisma.InputJsonValue,
      auditMeta: {
        topException: data.topException,
        specialReasons: data.specialReasons,
        creditWarn: data.credit.warn,
        creditPct: data.credit.pct,
      },
    });
  });
}

export function parseQuotationData(json: Prisma.JsonValue): QuotationData {
  return quotationDataSchema.parse(json);
}
