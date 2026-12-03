import type { RfqStatus, Role } from "@prisma/client";
import type { QuotationInput } from "@/modules/quotation/schema";
import type { RfqData } from "./schema";

/**
 * Alur RFQ (fungsi murni):
 *   NEW (dibuat Sales) → ACCEPTED (diterima SSS, SLA 4 jam kerja) → QUOTED (Quotation dibuat)
 *   NEW / ACCEPTED → CANCELLED (dibatalkan Sales pembuatnya, alasan wajib)
 * Menerima RFQ tidak menyetujui apa pun: Quotation tetap lewat approval biasa.
 */
export type RfqState = { status: RfqStatus; requestedById: string; assignedToId: string | null };
export type RfqActor = { id: string; role: Role };

export const RFQ_STATUS_LABELS: Record<RfqStatus, string> = {
  NEW: "Baru",
  ACCEPTED: "Diterima SSS",
  QUOTED: "Quotation dibuat",
  CANCELLED: "Dibatalkan",
};

export const RFQ_STATUS_STYLES: Record<RfqStatus, string> = {
  NEW: "pill-warn",
  ACCEPTED: "pill-info",
  QUOTED: "pill-acc",
  CANCELLED: "pill-bad",
};

export const canCreateRfq = (actor: RfqActor) => actor.role === "SALES";

export const canAcceptRfq = (rfq: RfqState, actor: RfqActor) => actor.role === "SSS" && rfq.status === "NEW";

export const canQuoteRfq = (rfq: RfqState, actor: RfqActor) =>
  actor.role === "SSS" && rfq.status === "ACCEPTED" && rfq.assignedToId === actor.id;

export const canCancelRfq = (rfq: RfqState, actor: RfqActor) =>
  actor.id === rfq.requestedById && (rfq.status === "NEW" || rfq.status === "ACCEPTED");

/** Diskon (%) supaya harga net = harga target. Dibulatkan 2 desimal; 0 bila target ≥ list. */
export function discountForTarget(listPrice: number, targetPrice: number | undefined): number {
  if (!targetPrice || listPrice <= 0 || targetPrice >= listPrice) return 0;
  return Math.round((1 - targetPrice / listPrice) * 10_000) / 100;
}

/**
 * Isi awal form Quotation dari RFQ. Harga satuan = list price Odoo; harga target Sales diterjemahkan
 * menjadi diskon, supaya aturan Quotation khusus (diskon > 35% / > 50%) tetap berlaku. SSS bisa mengubah.
 */
export function quotationInputFromRfq(rfq: RfqData): QuotationInput {
  return {
    customerId: rfq.customerId,
    items: rfq.lines.map((l) => ({
      productId: l.productId,
      qty: l.qty,
      unitPrice: l.listPrice,
      discount: discountForTarget(l.listPrice, l.targetPrice),
    })),
    top: rfq.top,
    validityDays: 30,
    specialTypes: rfq.specialTypes,
    notes: rfq.notes,
    delivery: { terms: rfq.delivery.terms, city: rfq.delivery.city },
  };
}

/**
 * Hak membalas RFQ ke Sales (fungsi murni):
 * - "accept": RFQ masih NEW → SSS mana pun boleh "Terima & balas" (menerima + membalas dalam satu langkah).
 * - "reply": RFQ sudah diterima / dibuatkan Quotation → hanya SSS yang menanganinya.
 * - null: tidak boleh (bukan SSS, RFQ dibatalkan, atau ditangani SSS lain).
 */
export function replyPermission(rfq: RfqState, actor: RfqActor): "accept" | "reply" | null {
  if (actor.role !== "SSS") return null;
  if (rfq.status === "NEW") return "accept";
  if ((rfq.status === "ACCEPTED" || rfq.status === "QUOTED") && rfq.assignedToId === actor.id) return "reply";
  return null;
}
