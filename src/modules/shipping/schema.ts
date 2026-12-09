import { z } from "zod";

/** Syarat pengiriman yang dipakai RFQ dan Quotation. */
export const DELIVERY_TERMS = ["FRANCO", "FOB"] as const;
export type DeliveryTerms = (typeof DELIVERY_TERMS)[number];

export const DELIVERY_LABELS: Record<DeliveryTerms, string> = {
  FRANCO: "Franco (dikirim ke customer)",
  FOB: "FOB (diambil customer)",
};

const text = (max: number) => z.string().trim().max(max).optional().default("");

/**
 * Pengiriman Quotation. Franco: dikirim ke recipient (alamat lengkap). FOB: diambil di titik serah.
 * Semua field boleh kosong saat draf; field wajib dicek saat diajukan (`quotationGaps`).
 */
export const deliveryInputSchema = z.object({
  terms: z.enum(DELIVERY_TERMS),
  /** Franco: kota tujuan. */
  city: text(100),
  /** Tarif yang dipakai sebagai acuan ongkir (opsional, hanya untuk Franco). */
  shippingRateId: z.string().optional(),
  recipientCompany: text(200),
  recipientPic: text(120),
  recipientPhone: text(40),
  /** Franco: alamat lengkap. */
  address: text(500),
  province: text(100),
  postalCode: text(10),
  /** FOB: titik serah (gudang / lokasi pengambilan). */
  handoverPoint: text(200),
  notes: text(1000),
});

export type DeliveryInput = z.infer<typeof deliveryInputSchema>;

/** Snapshot estimasi ongkir yang disimpan di Quotation (acuan, tidak masuk total). */
export const shippingSnapshotSchema = z.object({
  rateId: z.string(),
  origin: z.string(),
  destinationCity: z.string(),
  vehicle: z.string(),
  carrier: z.string(),
  capacityKg: z.number(),
  weightKg: z.number(),
  trips: z.number(),
  cost: z.number(),
  perKg: z.number(),
});

export type ShippingSnapshot = z.infer<typeof shippingSnapshotSchema>;
