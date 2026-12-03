import type { Role } from "@prisma/client";
import { formatRupiah } from "@/lib/format";
import { TOP_LABELS, type TopOption } from "@/modules/quotation/top";

/**
 * Penerimaan PO (SOP P-BIS-04): SSS mencatat PO customer, sistem membandingkan dengan Quotation yang
 * disetujui dan mengecek credit limit, lalu Leader SS menyetujui Sales Order.
 * Semua cek hanya MENANDAI. Keputusan tetap di Leader SS; tidak ada blokir atau approve otomatis.
 */
export const PURCHASE_ORDER_CHAIN: readonly Role[] = ["LEADER_SS"];

export type PoIssueKind = "PRODUCT" | "PRICE" | "TOP" | "EXPIRED" | "QTY" | "NOT_ORDERED";
export type PoIssue = { kind: PoIssueKind; severity: "mismatch" | "info"; message: string };

type PoSide = {
  items: readonly { productId: string; name: string; qty: number; unitPrice: number }[];
  top: TopOption;
  poDate: string; // YYYY-MM-DD
};
type QuotationSide = {
  lines: readonly { productId: string; name: string; qty: number; unitPrice: number; netPrice?: number }[];
  top: TopOption;
  validityDays: number;
  approvedAt: Date | null;
};

/** Selisih PO vs Quotation. "mismatch" wajib dijelaskan SSS; "info" hanya catatan. */
export function comparePoToQuotation(po: PoSide, q: QuotationSide): PoIssue[] {
  const issues: PoIssue[] = [];
  for (const item of po.items) {
    const line = q.lines.find((l) => l.productId === item.productId);
    if (!line) {
      issues.push({ kind: "PRODUCT", severity: "mismatch", message: `${item.name} tidak ada di Quotation` });
      continue;
    }
    const net = line.netPrice ?? line.unitPrice;
    if (item.unitPrice !== net) {
      issues.push({
        kind: "PRICE",
        severity: "mismatch",
        message: `Harga ${item.name}: PO ${formatRupiah(item.unitPrice)}, Quotation ${formatRupiah(net)}`,
      });
    }
    if (item.qty !== line.qty) {
      issues.push({ kind: "QTY", severity: "info", message: `Qty ${item.name}: PO ${item.qty}, Quotation ${line.qty}` });
    }
  }
  for (const line of q.lines) {
    if (!po.items.some((i) => i.productId === line.productId)) {
      issues.push({ kind: "NOT_ORDERED", severity: "info", message: `${line.name} ada di Quotation tetapi tidak dipesan` });
    }
  }
  if (po.top !== q.top) {
    issues.push({ kind: "TOP", severity: "mismatch", message: `TOP: PO ${TOP_LABELS[po.top]}, Quotation ${TOP_LABELS[q.top]}` });
  }
  if (q.approvedAt) {
    const expires = new Date(q.approvedAt.getTime() + q.validityDays * 86_400_000);
    const poDate = new Date(`${po.poDate}T00:00:00+07:00`);
    if (poDate > expires) {
      issues.push({ kind: "EXPIRED", severity: "mismatch", message: `PO dibuat setelah masa berlaku Quotation (${q.validityDays} hari) habis` });
    }
  }
  return issues;
}

export const hasMismatch = (issues: readonly Pick<PoIssue, "severity">[]) => issues.some((i) => i.severity === "mismatch");

export type CreditCheck = {
  /** CBD tidak memakai credit limit. */
  applicable: boolean;
  limit: number;
  outstanding: number;
  poTotal: number;
  /** Piutang berjalan + nilai PO ini. */
  exposure: number;
  over: boolean;
  /** Sisa limit sebelum PO ini (bisa negatif). */
  headroom: number;
};

/** Cek "Lewat credit limit?" (flowchart P-BIS-04). Nilai sebelum PPN. */
export function creditCheck(input: { top: TopOption; limit: number; outstanding: number; poTotal: number }): CreditCheck {
  const applicable = input.top !== "CBD";
  const exposure = input.outstanding + input.poTotal;
  return {
    applicable,
    limit: input.limit,
    outstanding: input.outstanding,
    poTotal: input.poTotal,
    exposure,
    over: applicable && exposure > input.limit,
    headroom: input.limit - input.outstanding,
  };
}
