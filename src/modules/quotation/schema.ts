import { z } from "zod";
import { TOP_OPTIONS } from "./top";

/** Input form SPH dari Sales. Dipakai di client (form) dan server (validasi ulang). */
export const quotationInputSchema = z.object({
  customerId: z.string().min(1, "Customer wajib dipilih"),
  items: z
    .array(
      z.object({
        productId: z.string().min(1, "Produk wajib dipilih"),
        qty: z.coerce.number().positive("Qty harus lebih dari 0"),
        unitPrice: z.coerce.number().int("Harga harus bilangan bulat (Rupiah)").nonnegative("Harga tidak boleh negatif"),
      }),
    )
    .min(1, "Minimal 1 item"),
  top: z.enum(TOP_OPTIONS),
  validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal berlaku wajib diisi"),
  notes: z.string().max(2000).optional().default(""),
});

export type QuotationInput = z.infer<typeof quotationInputSchema>;

/** Data SPH yang disimpan di Document.data: input + snapshot data Odoo saat disimpan. */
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
      subtotal: z.number(),
    }),
  ),
  repeatOrderCount: z.number().int(),
  total: z.number(),
});

export type QuotationData = z.infer<typeof quotationDataSchema>;
