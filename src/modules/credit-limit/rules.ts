import type { Role } from "@prisma/client";
import type { OdooSaleOrder } from "@/lib/odoo";
import { countRepeatOrders } from "@/modules/quotation/top";

/**
 * Pengajuan Batas Kredit (F-P-BIS-06-02, SOP P-BIS-06):
 * Sales mengajukan → Leader Bisnis → Leader SS (lengkapi, kirim ke Finance) → Finance (proses).
 * Setelah disetujui, Leader SS menyimpan limit di Odoo (langkah manual, ≤ 1 minggu).
 */
export const CREDIT_LIMIT_CHAIN: readonly Role[] = ["LEADER_BISNIS", "LEADER_SS", "FINANCE"];

/** Ringkasan riwayat order customer untuk bahan pertimbangan approver (bukan rekomendasi otomatis). */
export function orderStats(orders: readonly OdooSaleOrder[], now: Date = new Date()) {
  const counted = orders.filter((o) => o.state === "confirmed" || o.state === "done");
  const since = new Date(now);
  since.setFullYear(since.getFullYear() - 1);
  const last12 = counted.filter((o) => new Date(`${o.date}T00:00:00Z`) >= since);
  return {
    repeatOrderCount: countRepeatOrders(orders),
    orderCount12m: last12.length,
    orderValue12m: last12.reduce((s, o) => s + o.amountTotal, 0),
  };
}

export type ApprovedLimit = { requestedLimit: number; approvedAt: Date; number: string | null };

export type EffectiveLimit = {
  limit: number;
  source: "odoo" | "app";
  /** Pengajuan yang disetujui di aplikasi (bila sumbernya "app"). */
  number?: string | null;
};

/**
 * Limit yang berlaku untuk cek PO: pengajuan terakhir yang sudah disetujui di aplikasi, bila ada
 * (Fase 1 belum menulis ke Odoo), selain itu limit di Odoo.
 */
export function effectiveCreditLimit(odooLimit: number, approved: readonly ApprovedLimit[]): EffectiveLimit {
  const latest = [...approved].sort((a, b) => b.approvedAt.getTime() - a.approvedAt.getTime())[0];
  return latest
    ? { limit: latest.requestedLimit, source: "app", number: latest.number }
    : { limit: odooLimit, source: "odoo" };
}
