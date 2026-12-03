import { z } from "zod";
import { SPECIAL_TYPES } from "@/modules/quotation/rules";
import { TOP_OPTIONS } from "@/modules/quotation/top";
import { DELIVERY_TERMS } from "@/modules/shipping/schema";

/**
 * RFQ (permintaan penawaran) dari Sales ke Sales Support. Flowchart P-BIS-01/02:
 * "Kirim data: produk, qty, kemasan, harga, TOP, franco".
 */
export const rfqInputSchema = z.object({
  customerId: z.string().min(1, "Customer wajib dipilih"),
  items: z
    .array(
      z.object({
        productId: z.string().min(1, "Produk wajib dipilih"),
        qty: z.coerce.number().positive("Qty harus lebih dari 0"),
        /** Harga yang diminta customer / target Sales (opsional). */
        targetPrice: z.coerce.number().int("Harga harus bilangan bulat (Rupiah)").nonnegative().optional(),
      }),
    )
    .min(1, "Minimal 1 produk"),
  top: z.enum(TOP_OPTIONS),
  delivery: z.object({
    terms: z.enum(DELIVERY_TERMS),
    city: z.string().trim().max(100).optional().default(""),
  }),
  specialTypes: z.array(z.enum(SPECIAL_TYPES)).default([]),
  neededBy: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  notes: z.string().max(2000).optional().default(""),
});

export type RfqInput = z.infer<typeof rfqInputSchema>;

export const rfqDataSchema = rfqInputSchema.extend({
  customer: z.object({ id: z.string(), name: z.string(), city: z.string() }),
  lines: z.array(
    z.object({
      productId: z.string(),
      code: z.string(),
      name: z.string(),
      uom: z.string(),
      qty: z.number(),
      listPrice: z.number(),
      targetPrice: z.number().optional(),
    }),
  ),
});

export type RfqData = z.infer<typeof rfqDataSchema>;
