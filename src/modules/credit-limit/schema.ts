import { z } from "zod";
import { TOP_OPTIONS } from "@/modules/quotation/top";

export const creditLimitInputSchema = z.object({
  customerId: z.string().min(1, "Customer wajib dipilih"),
  requestedLimit: z.coerce
    .number()
    .int("Limit harus bilangan bulat (Rupiah)")
    .positive("Limit yang diajukan harus lebih dari 0"),
  requestedTop: z.enum(TOP_OPTIONS),
  reason: z.string().trim().min(10, "Alasan minimal 10 karakter").max(2000),
  /** PO yang memicu pengajuan (lewat credit limit), bila ada. */
  sourcePurchaseOrderId: z.string().optional(),
});

export type CreditLimitInput = z.infer<typeof creditLimitInputSchema>;

export const creditLimitDataSchema = creditLimitInputSchema.extend({
  customer: z.object({ id: z.string(), name: z.string(), city: z.string() }),
  currentLimit: z.number(),
  outstanding: z.number(),
  repeatOrderCount: z.number(),
  orderCount12m: z.number(),
  orderValue12m: z.number(),
  sourcePurchaseOrderNumber: z.string().nullable().optional(),
});

export type CreditLimitData = z.infer<typeof creditLimitDataSchema>;
