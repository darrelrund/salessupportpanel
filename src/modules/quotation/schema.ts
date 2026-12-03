import { z } from "zod";
import { deliveryInputSchema, shippingSnapshotSchema } from "@/modules/shipping/schema";
import { SPECIAL_TYPES } from "./rules";
import { TOP_OPTIONS } from "./top";

/** Input form Quotation dari SSS. Dipakai di client (form) dan server (validasi ulang). */
export const quotationInputSchema = z.object({
  customerId: z.string().min(1, "Customer wajib dipilih"),
  items: z
    .array(
      z.object({
        productId: z.string().min(1, "Produk wajib dipilih"),
        qty: z.coerce.number().positive("Qty harus lebih dari 0"),
        unitPrice: z.coerce.number().int("Harga harus bilangan bulat (Rupiah)").nonnegative("Harga tidak boleh negatif"),
        discount: z.coerce.number().min(0, "Diskon minimal 0%").max(100, "Diskon maksimal 100%").default(0),
      }),
    )
    .min(1, "Minimal 1 item"),
  top: z.enum(TOP_OPTIONS),
  validityDays: z.coerce.number().int("Masa berlaku harus bilangan bulat").min(1, "Masa berlaku minimal 1 hari").max(365).default(30),
  specialTypes: z.array(z.enum(SPECIAL_TYPES)).default([]),
  notes: z.string().max(2000).optional().default(""),
  /** Franco / FOB + tarif acuan ongkir. Opsional untuk data lama. */
  delivery: deliveryInputSchema.optional(),
});

export type QuotationInput = z.infer<typeof quotationInputSchema>;

/** Data Quotation yang disimpan di Document.data: input + snapshot data Odoo + hasil aturan saat disimpan. */
export const quotationDataSchema = quotationInputSchema.extend({
  customer: z.object({
    id: z.string(),
    name: z.string(),
    address: z.string(),
    city: z.string(),
    npwp: z.string().optional(),
  }),
  lines: z.array(
    z.object({
      productId: z.string(),
      code: z.string(),
      name: z.string(),
      uom: z.string(),
      qty: z.number(),
      unitPrice: z.number(),
      discount: z.number().default(0),
      netPrice: z.number().optional(),
      subtotal: z.number(),
      weightKg: z.number().optional(),
    }),
  ),
  totalWeightKg: z.number().optional(),
  /** Estimasi ongkir (acuan untuk harga Franco). Tidak dijumlahkan ke total Quotation. */
  shipping: shippingSnapshotSchema.optional(),
  repeatOrderCount: z.number().int(),
  topException: z.boolean().default(false),
  specialReasons: z.array(z.string()).default([]),
  total: z.number(),
});

export type QuotationData = z.infer<typeof quotationDataSchema>;
