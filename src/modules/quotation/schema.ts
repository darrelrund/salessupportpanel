import { z } from "zod";
import { deliveryInputSchema, shippingSnapshotSchema } from "@/modules/shipping/schema";
import { PACKAGING_CODES } from "./pricing";
import { SPECIAL_TYPES } from "./rules";
import { TOP_OPTIONS } from "./top";

/** Daftar cc dari form ("a@x.com, b@y.com") atau array. */
const emailList = z.preprocess(
  (v) => (typeof v === "string" ? v.split(/[\s,;]+/).filter(Boolean) : v),
  z.array(z.string().trim().email("Email cc tidak valid")).max(10, "Maksimal 10 email cc").default([]),
);

/** PIC customer penerima Quotation (email + cc). Dipakai juga di RFQ. */
export const picSchema = z
  .object({
    email: z.string().trim().email("Email PIC tidak valid").or(z.literal("")).default(""),
    cc: emailList,
  })
  .default({ email: "", cc: [] });

/** Input form Quotation dari SSS. Dipakai di client (form) dan server (validasi ulang). */
export const quotationInputSchema = z.object({
  customerId: z.string().min(1, "Customer wajib dipilih"),
  items: z
    .array(
      z.object({
        productId: z.string().min(1, "Produk wajib dipilih"),
        packaging: z.enum(PACKAGING_CODES, { message: "Kemasan wajib dipilih" }),
        qty: z.coerce.number().int("Qty harus bilangan bulat (jumlah kemasan)").positive("Qty harus lebih dari 0"),
        discount: z.coerce.number().min(0, "Diskon minimal 0%").max(100, "Diskon maksimal 100%").default(0),
      }),
    )
    .min(1, "Minimal 1 item"),
  top: z.enum(TOP_OPTIONS),
  validityDays: z.coerce.number().int("Masa berlaku harus bilangan bulat").min(1, "Masa berlaku minimal 1 hari").max(365).default(30),
  specialTypes: z.array(z.enum(SPECIAL_TYPES)).default([]),
  notes: z.string().max(2000).optional().default(""),
  /** PIC customer penerima Quotation (email + cc). */
  pic: picSchema,
  /** Franco / FOB, recipient, dan tarif acuan ongkir. Wajib lengkap saat diajukan. */
  delivery: deliveryInputSchema.optional(),
  /** Waktu pengiriman (isian bebas, mis. "7 hari kerja setelah PO"). */
  deliveryTime: z.string().trim().max(200).optional().default(""),
  /** Ketentuan tambahan untuk Quotation Letter. */
  additionalTerms: z.string().max(2000).optional().default(""),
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
      family: z.string(),
      variant: z.string(),
      packaging: z.enum(PACKAGING_CODES),
      liters: z.number(),
      pricePerLiter: z.number(),
      /** Label kemasan, mis. "Drum 200 L". */
      uom: z.string(),
      qty: z.number(),
      /** Initial price per kemasan = PL per liter × isi kemasan. */
      unitPrice: z.number(),
      discount: z.number().default(0),
      /** Final price per kemasan setelah diskon. */
      netPrice: z.number(),
      subtotal: z.number(),
      weightKg: z.number(),
    }),
  ),
  totalWeightKg: z.number().optional(),
  /** Estimasi ongkir (acuan untuk harga Franco). Tidak dijumlahkan ke total Quotation. */
  shipping: shippingSnapshotSchema.optional(),
  repeatOrderCount: z.number().int(),
  topException: z.boolean().default(false),
  specialReasons: z.array(z.string()).default([]),
  /** Pemakaian credit limit setelah Quotation ini (hanya peringatan). */
  credit: z.object({
    applicable: z.boolean(),
    limit: z.number(),
    outstanding: z.number(),
    exposure: z.number(),
    pct: z.number().nullable(),
    warn: z.boolean(),
    source: z.enum(["odoo", "app"]),
    sourceNumber: z.string().nullable(),
  }),
  total: z.number(),
});

export type QuotationData = z.infer<typeof quotationDataSchema>;
