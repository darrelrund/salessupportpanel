import type { OdooSaleOrder } from "@/lib/odoo";

/**
 * Aturan TOP (Term of Payment), lihat CLAUDE.md:
 * - Standar: customer dengan < 3 repeat order memakai CBD.
 * - TOP kredit untuk customer < 3 repeat order BOLEH dipilih, tetapi Quotation ditandai "TOP di luar standar"
 *   dan Leader Bisnis yang memutuskan saat approval. Sistem tidak memblokir dan tidak menyetujui sendiri.
 * - Repeat order = sales order berstatus confirmed/done, sepanjang waktu.
 */
export const TOP_OPTIONS = ["CBD", "NET14", "NET30", "NET45"] as const;
export type TopOption = (typeof TOP_OPTIONS)[number];

export const TOP_LABELS: Record<TopOption, string> = {
  CBD: "CBD (Cash Before Delivery)",
  NET14: "TOP 14 hari",
  NET30: "TOP 30 hari",
  NET45: "TOP 45 hari",
};

export const REPEAT_ORDER_THRESHOLD = 3;

const COUNTED_STATES = new Set<OdooSaleOrder["state"]>(["confirmed", "done"]);

export function countRepeatOrders(orders: readonly OdooSaleOrder[]): number {
  return orders.filter((o) => COUNTED_STATES.has(o.state)).length;
}

/** TOP yang sesuai standar untuk jumlah repeat order ini. */
export function standardTopOptions(repeatOrderCount: number): TopOption[] {
  return repeatOrderCount >= REPEAT_ORDER_THRESHOLD ? [...TOP_OPTIONS] : ["CBD"];
}

/** true bila TOP kredit dipilih untuk customer yang belum mencapai 3 repeat order. */
export function isTopException(top: TopOption, repeatOrderCount: number): boolean {
  return !standardTopOptions(repeatOrderCount).includes(top);
}
