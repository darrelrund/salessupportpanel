import type { Prisma, QuotationRequest } from "@prisma/client";
import type { Tx } from "@/lib/db";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { nextDocumentNumber } from "@/lib/numbering";
import { getOdooAdapter, type OdooAdapter } from "@/lib/odoo";
import { normalizeNote } from "@/lib/approval/engine";
import { UserFacingError } from "@/lib/errors";
import { rfqDataSchema, rfqInputSchema, type RfqData } from "./schema";
import { canAcceptRfq, canCancelRfq, canCreateRfq, replyPermission, type RfqActor } from "./rules";
import { hasUnfilledPlaceholder, isReplyTemplateKey, REPLY_MAX_LENGTH, REPLY_TEMPLATES, templatesFor } from "./reply-templates";

export class RfqError extends UserFacingError {
  constructor(message: string) {
    super(message);
    this.name = "RfqError";
  }
}

export async function buildRfqData(rawInput: unknown, odoo: OdooAdapter = getOdooAdapter()): Promise<RfqData> {
  const parsed = rfqInputSchema.safeParse(rawInput);
  if (!parsed.success) throw new RfqError(parsed.error.issues[0]?.message ?? "Data RFQ tidak valid.");
  const input = parsed.data;
  const customer = await odoo.getCustomer(input.customerId);
  if (!customer) throw new RfqError("Customer tidak ditemukan di Odoo.");
  const lines = await Promise.all(
    input.items.map(async (item) => {
      const p = await odoo.getProduct(item.productId);
      if (!p) throw new RfqError(`Produk ${item.productId} tidak ditemukan di Odoo.`);
      return {
        productId: p.id,
        code: p.code,
        name: p.name,
        uom: p.uom,
        qty: item.qty,
        listPrice: p.listPrice,
        targetPrice: item.targetPrice,
      };
    }),
  );
  return rfqDataSchema.parse({
    ...input,
    delivery: { ...input.delivery, city: input.delivery.city || (input.delivery.terms === "FRANCO" ? customer.city : "") },
    customer: { id: customer.id, name: customer.name, city: customer.city },
    lines,
  });
}

/** Sales membuat RFQ. Nomor RFQ diberikan saat dibuat; RFQ langsung masuk antrean SSS. */
export async function createRfq(actor: RfqActor, rawInput: unknown) {
  if (!canCreateRfq(actor)) throw new RfqError("RFQ dibuat oleh Sales.");
  const data = await buildRfqData(rawInput);
  return prisma.$transaction(async (tx) => {
    const number = await nextDocumentNumber(tx, "RFQ");
    const rfq = await tx.quotationRequest.create({
      data: { number, data: data as Prisma.InputJsonValue, customerId: data.customerId, requestedById: actor.id },
    });
    await writeAudit(tx, {
      actorId: actor.id,
      action: "RFQ_CREATED",
      entityType: "QuotationRequest",
      entityId: rfq.id,
      toStatus: rfq.status,
      metadata: { number },
    });
    return rfq;
  });
}

/** Terima RFQ di dalam transaksi: NEW → ACCEPTED, jadi milik SSS ini. Aman terhadap SSS lain yang menerima bersamaan. */
async function acceptRfqTx(tx: Tx, rfq: QuotationRequest, actor: RfqActor) {
  if (!canAcceptRfq(rfq, actor)) throw new RfqError("RFQ ini tidak bisa diterima (sudah diproses, atau Anda bukan SSS).");
  const updated = await tx.quotationRequest.updateMany({
    where: { id: rfq.id, status: "NEW" },
    data: { status: "ACCEPTED", assignedToId: actor.id, acceptedAt: new Date() },
  });
  if (updated.count !== 1) throw new RfqError("RFQ sudah diterima SSS lain. Muat ulang halaman.");
  await writeAudit(tx, {
    actorId: actor.id,
    action: "RFQ_ACCEPTED",
    entityType: "QuotationRequest",
    entityId: rfq.id,
    fromStatus: "NEW",
    toStatus: "ACCEPTED",
    metadata: { number: rfq.number },
  });
}

/** SSS menerima RFQ (= "balas penerimaan" di SOP). RFQ jadi milik SSS tersebut. */
export async function acceptRfq(actor: RfqActor, rfqId: string) {
  return prisma.$transaction(async (tx) => {
    const rfq = await tx.quotationRequest.findUnique({ where: { id: rfqId } });
    if (!rfq) throw new RfqError("RFQ tidak ditemukan.");
    await acceptRfqTx(tx, rfq, actor);
  });
}

/**
 * SSS membalas Sales pembuat RFQ dengan teks dari template (boleh diedit). Bila RFQ masih NEW, sekaligus menerimanya
 * ("Terima & balas"). Balasan hanya tersimpan di aplikasi (dilihat Sales di halaman RFQ); tidak mengubah apa pun lainnya.
 */
export async function sendRfqReply(actor: RfqActor, rfqId: string, input: { template: unknown; body: unknown }) {
  if (!isReplyTemplateKey(input.template)) throw new RfqError("Template balasan tidak dikenal.");
  const template = input.template;
  const body = typeof input.body === "string" ? input.body.replace(/\r\n/g, "\n").trim() : "";
  if (!body) throw new RfqError("Isi balasan wajib diisi.");
  if (body.length > REPLY_MAX_LENGTH) throw new RfqError(`Balasan maksimal ${REPLY_MAX_LENGTH} karakter.`);
  if (hasUnfilledPlaceholder(body)) throw new RfqError("Lengkapi bagian dalam [kurung siku] sebelum mengirim.");

  return prisma.$transaction(async (tx) => {
    const rfq = await tx.quotationRequest.findUnique({ where: { id: rfqId } });
    if (!rfq) throw new RfqError("RFQ tidak ditemukan.");
    const permission = replyPermission(rfq, actor);
    if (!permission) throw new RfqError("Hanya SSS yang menangani RFQ ini yang bisa membalas.");
    if (!templatesFor(rfq.status).includes(template)) {
      throw new RfqError(`Template "${REPLY_TEMPLATES[template].label}" tidak sesuai untuk status RFQ ini.`);
    }
    if (permission === "accept") await acceptRfqTx(tx, rfq, actor);
    const reply = await tx.rfqReply.create({ data: { rfqId: rfq.id, template, body, sentById: actor.id } });
    const status = permission === "accept" ? "ACCEPTED" : rfq.status;
    await writeAudit(tx, {
      actorId: actor.id,
      action: "RFQ_REPLIED",
      entityType: "QuotationRequest",
      entityId: rfq.id,
      fromStatus: status,
      toStatus: status,
      note: `Balasan ke Sales: ${REPLY_TEMPLATES[template].label}`,
      metadata: { replyId: reply.id, template, number: rfq.number },
    });
    return { reply, accepted: permission === "accept" };
  });
}

/** Tandai balasan sudah dibaca saat Sales pembuat RFQ membuka halamannya (untuk Pesan & alarm). */
export async function markRfqRepliesRead(viewer: RfqActor, rfq: { id: string; requestedById: string }) {
  if (viewer.id !== rfq.requestedById) return;
  await prisma.rfqReply.updateMany({ where: { rfqId: rfq.id, readAt: null }, data: { readAt: new Date() } });
}

/** Sales membatalkan RFQ miliknya sebelum dibuatkan Quotation. Alasan wajib. */
export async function cancelRfq(actor: RfqActor, rfqId: string, rawReason: string) {
  const reason = normalizeNote(rawReason);
  if (!reason) throw new RfqError("Alasan pembatalan wajib diisi.");
  return prisma.$transaction(async (tx) => {
    const rfq = await tx.quotationRequest.findUnique({ where: { id: rfqId } });
    if (!rfq) throw new RfqError("RFQ tidak ditemukan.");
    if (!canCancelRfq(rfq, actor)) throw new RfqError("RFQ ini tidak bisa dibatalkan.");
    const updated = await tx.quotationRequest.updateMany({
      where: { id: rfq.id, status: rfq.status },
      data: { status: "CANCELLED", cancelReason: reason },
    });
    if (updated.count !== 1) throw new RfqError("RFQ sudah berubah status. Muat ulang halaman.");
    await writeAudit(tx, {
      actorId: actor.id,
      action: "RFQ_CANCELLED",
      entityType: "QuotationRequest",
      entityId: rfq.id,
      fromStatus: rfq.status,
      toStatus: "CANCELLED",
      note: reason,
      metadata: { number: rfq.number },
    });
  });
}

export function parseRfqData(json: Prisma.JsonValue): RfqData {
  return rfqDataSchema.parse(json);
}
