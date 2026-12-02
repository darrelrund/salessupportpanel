import type { OdooSaleOrder } from "@/lib/odoo";

/**
 * Aturan TOP (Term of Payment), lihat CLAUDE.md:
 * - Customer baru wajib CBD.
 * - TOP kredit baru boleh jika customer punya ≥ 3 repeat order.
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

export function allowedTopOptions(repeatOrderCount: number): TopOption[] {
  return repeatOrderCount >= REPEAT_ORDER_THRESHOLD ? [...TOP_OPTIONS] : ["CBD"];
}

export function isTopAllowed(top: TopOption, repeatOrderCount: number): boolean {
  return allowedTopOptions(repeatOrderCount).includes(top);
}
