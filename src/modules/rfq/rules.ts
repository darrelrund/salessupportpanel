import type { RfqStatus, Role } from "@prisma/client";
import type { RegistrationInput } from "@/modules/customer-registration/schema";
import type { QuotationInput } from "@/modules/quotation/schema";
import type { DeliveryInput } from "@/modules/shipping/schema";
import type { RfqData } from "./schema";

/**
 * Alur RFQ (fungsi murni):
 *   NEW (dibuat Sales) → ACCEPTED (diterima SSS, SLA 4 jam kerja) → QUOTED (Quotation dibuat)
 *   NEW / ACCEPTED → CANCELLED (dibatalkan Sales pembuatnya, alasan wajib)
 * Menerima RFQ tidak menyetujui apa pun: Quotation tetap lewat approval biasa.
 *
 * RFQ customer baru (prospek, `customerId` null): SSS yang menangani membuat Pendaftaran Customer dari data prospek,
 * lalu menghubungkan RFQ ke customer Odoo setelah terdaftar. Quotation baru bisa dibuat setelah terhubung, supaya
 * repeat order, TOP standar, dan credit limit tetap dibaca dari Odoo.
 */
export type RfqState = { status: RfqStatus; requestedById: string; assignedToId: string | null; customerId: string | null };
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

/** RFQ ini milik SSS tersebut dan masih diproses (sudah diterima, belum ada Quotation). */
const handledBy = (rfq: RfqState, actor: RfqActor) => actor.role === "SSS" && rfq.status === "ACCEPTED" && rfq.assignedToId === actor.id;

export const isProspectRfq = (rfq: Pick<RfqState, "customerId">) => !rfq.customerId;

/** Quotation hanya untuk customer Odoo: RFQ prospek harus dihubungkan dulu. */
export const canQuoteRfq = (rfq: RfqState, actor: RfqActor) => handledBy(rfq, actor) && !isProspectRfq(rfq);

/** SSS yang menangani RFQ prospek boleh menghubungkannya ke customer Odoo (sekali). */
export const canLinkRfqCustomer = (rfq: RfqState, actor: RfqActor) => handledBy(rfq, actor) && isProspectRfq(rfq);

/** SSS yang menangani RFQ prospek boleh membuat Pendaftaran Customer darinya (satu pendaftaran per RFQ). */
export const canRegisterFromRfq = (rfq: RfqState & { registrationId: string | null }, actor: RfqActor) =>
  canLinkRfqCustomer(rfq, actor) && !rfq.registrationId;

export const canCancelRfq = (rfq: RfqState, actor: RfqActor) =>
  actor.id === rfq.requestedById && (rfq.status === "NEW" || rfq.status === "ACCEPTED");

/** Diskon (%) supaya harga net = harga target (keduanya per kemasan). Dibulatkan 2 desimal; 0 bila target ≥ harga awal. */
export function discountForTarget(listPrice: number, targetPrice: number | undefined): number {
  if (!targetPrice || listPrice <= 0 || targetPrice >= listPrice) return 0;
  return Math.round((1 - targetPrice / listPrice) * 10_000) / 100;
}

/**
 * Isi awal form Quotation dari RFQ. Harga awal per kemasan dihitung server dari harga PL per liter; harga target
 * Sales diterjemahkan menjadi diskon, supaya aturan Quotation khusus (diskon > 35% / > 50%) tetap berlaku.
 * SSS bisa mengubah.
 */
export function quotationInputFromRfq(rfq: RfqData): QuotationInput {
  return {
    customerId: rfq.customerId ?? "",
    items: rfq.lines.map((l) => ({
      productId: l.productId,
      packaging: l.packaging,
      qty: l.qty,
      discount: discountForTarget(l.listPrice, l.targetPrice),
    })),
    top: rfq.top,
    validityDays: 30,
    specialTypes: rfq.specialTypes,
    notes: rfq.notes,
    pic: { email: rfq.pic.email, cc: [...rfq.pic.cc] },
    delivery: { ...rfq.delivery },
    deliveryTime: rfq.deliveryTime,
    additionalTerms: "",
  };
}

type RfqDelivery = Omit<DeliveryInput, "shippingRateId">;

/**
 * Isian pengiriman yang kosong diisi dari data customer (Odoo / prospek): nama perusahaan recipient, dan untuk Franco
 * alamat + kota. Dipakai sama di form (pratinjau kekurangan) dan server (saat RFQ dibuat). Isian Sales tidak ditimpa.
 */
export function withDeliveryDefaults(d: RfqDelivery, customer: { name: string; address: string; city: string } | null): RfqDelivery {
  if (!customer) return d;
  const franco = d.terms === "FRANCO";
  return {
    ...d,
    recipientCompany: d.recipientCompany || customer.name,
    address: franco ? d.address || customer.address : "",
    city: franco ? d.city || customer.city : "",
  };
}

/** Isi awal Pendaftaran Customer dari data prospek RFQ (draf SSS; tetap dicek & dilengkapi SSS). */
export function registrationInputFromRfq(rfq: RfqData): RegistrationInput | null {
  const p = rfq.prospect;
  if (!p) return null;
  return {
    companyName: p.companyName,
    npwp: "",
    nib: "",
    pkp: false,
    address: p.address,
    city: p.city,
    picName: p.picName,
    picPhone: p.picPhone,
    picEmail: p.picEmail,
    requestedTop: rfq.top,
    documents: { nib: false, npwp: false, sppkp: false },
    notes: "",
    ocrFields: [],
    ocrSources: [],
    ocrVerified: false,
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
