import { z } from "zod";
import { PACKAGING_CODES } from "@/modules/quotation/pricing";
import { SPECIAL_TYPES } from "@/modules/quotation/rules";
import { picSchema } from "@/modules/quotation/schema";
import { TOP_OPTIONS } from "@/modules/quotation/top";
import { deliveryInputSchema } from "@/modules/shipping/schema";

/**
 * Customer baru (prospek) yang belum ada di Odoo. SSS membuat Pendaftaran Customer dari data ini, lalu menghubungkan
 * RFQ ke customer Odoo setelah terdaftar; Quotation baru bisa dibuat setelah itu.
 */
export const prospectSchema = z.object({
  companyName: z.string().trim().min(3, "Nama perusahaan prospek wajib diisi").max(200),
  city: z.string().trim().min(2, "Kota prospek wajib diisi").max(100),
  address: z.string().trim().min(5, "Alamat prospek wajib diisi").max(500),
  picName: z.string().trim().min(2, "Nama PIC prospek wajib diisi").max(100),
  picPhone: z.string().trim().min(6, "Telepon PIC prospek wajib diisi").max(30),
  picEmail: z.string().trim().email("Email PIC prospek tidak valid").or(z.literal("")).default(""),
});

export type Prospect = z.infer<typeof prospectSchema>;

/**
 * RFQ (permintaan penawaran) dari Sales ke Sales Support. Flowchart P-BIS-01/02:
 * "Kirim data: produk, qty, kemasan, harga, TOP, franco". Berisi juga PIC, recipient, dan delivery time supaya
 * Quotation dari RFQ ini bisa langsung diajukan. Customer: dari Odoo (`customerId`) ATAU prospek (`prospect`).
 */
export const rfqInputSchema = z
  .object({
    customerId: z.string().trim().optional().default(""),
    prospect: prospectSchema.optional(),
    items: z
      .array(
        z.object({
          productId: z.string().min(1, "Produk wajib dipilih"),
          packaging: z.enum(PACKAGING_CODES, { message: "Kemasan wajib dipilih" }),
          qty: z.coerce.number().int("Qty harus bilangan bulat (jumlah kemasan)").positive("Qty harus lebih dari 0"),
          /** Harga per kemasan yang diminta customer / target Sales (opsional). */
          targetPrice: z.coerce.number().int("Harga harus bilangan bulat (Rupiah)").nonnegative().optional(),
        }),
      )
      .min(1, "Minimal 1 produk"),
    top: z.enum(TOP_OPTIONS),
    pic: picSchema,
    /** Franco / FOB + recipient. Field wajib sama dengan saat Quotation diajukan (dicek di server saat RFQ dibuat). */
    delivery: deliveryInputSchema.omit({ shippingRateId: true }),
    /** Waktu pengiriman yang diminta (isian bebas). */
    deliveryTime: z.string().trim().max(200).optional().default(""),
    specialTypes: z.array(z.enum(SPECIAL_TYPES)).default([]),
    neededBy: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid")
      .optional()
      .or(z.literal("").transform(() => undefined)),
    notes: z.string().max(2000).optional().default(""),
  })
  .superRefine((v, ctx) => {
    if (!v.customerId && !v.prospect) ctx.addIssue({ code: "custom", path: ["customerId"], message: "Customer wajib dipilih" });
    if (v.customerId && v.prospect) {
      ctx.addIssue({ code: "custom", path: ["prospect"], message: "Pilih customer Odoo atau customer baru, bukan keduanya" });
    }
  });

export type RfqInput = z.input<typeof rfqInputSchema>;

export const rfqDataSchema = z.object({
  /** Customer Odoo; kosong ("") selama RFQ masih untuk prospek. */
  customerId: z.string().default(""),
  prospect: prospectSchema.optional(),
  items: z.array(z.object({ productId: z.string(), packaging: z.enum(PACKAGING_CODES), qty: z.number(), targetPrice: z.number().optional() })),
  top: z.enum(TOP_OPTIONS),
  pic: picSchema,
  delivery: deliveryInputSchema.omit({ shippingRateId: true }),
  deliveryTime: z.string().default(""),
  specialTypes: z.array(z.enum(SPECIAL_TYPES)).default([]),
  neededBy: z.string().optional(),
  notes: z.string().default(""),
  /** Customer untuk tampilan: dari Odoo, atau nama/kota prospek (id null). */
  customer: z.object({ id: z.string().nullable(), name: z.string(), city: z.string() }),
  lines: z.array(
    z.object({
      productId: z.string(),
      code: z.string(),
      name: z.string(),
      packaging: z.enum(PACKAGING_CODES),
      /** Label kemasan, mis. "Drum 200 L". */
      uom: z.string(),
      qty: z.number(),
      /** Harga awal per kemasan (PL per liter × isi kemasan). */
      listPrice: z.number(),
      targetPrice: z.number().optional(),
    }),
  ),
});

export type RfqData = z.infer<typeof rfqDataSchema>;
