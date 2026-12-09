import { z } from "zod";
import { TOP_OPTIONS } from "@/modules/quotation/top";
import { PACKAGING_CODES } from "@/modules/quotation/pricing";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid");

export const purchaseOrderInputSchema = z.object({
  customerId: z.string().min(1, "Customer wajib dipilih"),
  quotationId: z.string().min(1, "Quotation acuan wajib dipilih"),
  customerPoNumber: z.string().trim().min(1, "Nomor PO customer wajib diisi").max(100),
  poDate: isoDate,
  requestedDeliveryDate: isoDate.optional().or(z.literal("").transform(() => undefined)),
  /** Blanket PO: jadwal pengiriman dikonfirmasi bertahap. */
  blanket: z.boolean().default(false),
  top: z.enum(TOP_OPTIONS),
  items: z
    .array(
      z.object({
        productId: z.string().min(1, "Produk wajib dipilih"),
        packaging: z.enum(PACKAGING_CODES, { message: "Kemasan wajib dipilih" }),
        qty: z.coerce.number().positive("Qty harus lebih dari 0"),
        /** Harga per kemasan di PO. */
        unitPrice: z.coerce.number().int("Harga harus bilangan bulat (Rupiah)").nonnegative(),
      }),
    )
    .min(1, "Minimal 1 item"),
  /** Penjelasan SSS bila PO berbeda dari Quotation (wajib saat diajukan bila ada selisih). */
  mismatchNote: z.string().max(2000).optional().default(""),
});

export type PurchaseOrderInput = z.infer<typeof purchaseOrderInputSchema>;

export const purchaseOrderDataSchema = purchaseOrderInputSchema.extend({
  customer: z.object({ id: z.string(), name: z.string(), city: z.string() }),
  quotation: z.object({
    id: z.string(),
    number: z.string().nullable(),
    top: z.enum(TOP_OPTIONS),
    validityDays: z.number(),
    approvedAt: z.string().nullable(),
  }),
  lines: z.array(
    z.object({
      productId: z.string(),
      code: z.string(),
      name: z.string(),
      packaging: z.enum(PACKAGING_CODES),
      uom: z.string(),
      qty: z.number(),
      unitPrice: z.number(),
      subtotal: z.number(),
    }),
  ),
  total: z.number(),
  issues: z.array(z.object({ kind: z.string(), severity: z.enum(["mismatch", "info"]), message: z.string() })),
  credit: z.object({
    applicable: z.boolean(),
    limit: z.number(),
    outstanding: z.number(),
    poTotal: z.number(),
    exposure: z.number(),
    over: z.boolean(),
    headroom: z.number(),
    source: z.enum(["odoo", "app"]),
    sourceNumber: z.string().nullable().optional(),
  }),
});

export type PurchaseOrderData = z.infer<typeof purchaseOrderDataSchema>;
