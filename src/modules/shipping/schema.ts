import { z } from "zod";

/** Syarat pengiriman yang dipakai RFQ dan Quotation. */
export const DELIVERY_TERMS = ["FRANCO", "FOB"] as const;
export type DeliveryTerms = (typeof DELIVERY_TERMS)[number];

export const DELIVERY_LABELS: Record<DeliveryTerms, string> = {
  FRANCO: "Franco (dikirim ke customer)",
  FOB: "FOB (diambil customer)",
};

export const deliveryInputSchema = z.object({
  terms: z.enum(DELIVERY_TERMS),
  city: z.string().trim().max(100).optional().default(""),
  /** Tarif yang dipakai sebagai acuan ongkir (opsional, hanya untuk Franco). */
  shippingRateId: z.string().optional(),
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
