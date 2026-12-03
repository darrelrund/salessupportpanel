import type { DocumentStatus } from "@prisma/client";
import { maxDiscount } from "./rules";

/**
 * Riwayat Quotation & diskon per customer, untuk bahan pertimbangan approver (flowchart P-BIS-02:
 * "cek margin & riwayat diskon customer sebelum CCO/CEO approve"). Hanya data, bukan rekomendasi otomatis.
 */
export type HistoryDoc = {
  id: string;
  number: string | null;
  status: DocumentStatus;
  submittedAt: Date | null;
  total: number;
  discounts: readonly number[];
};

export function customerQuotationHistory(docs: readonly HistoryDoc[], excludeId?: string) {
  const submitted = docs
    .filter((d) => d.id !== excludeId && d.status !== "DRAFT")
    .sort((a, b) => (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0));
  const approved = submitted.filter((d) => d.status === "APPROVED");
  const approvedMax = approved.map((d) => maxDiscount(d.discounts));
  return {
    rows: submitted.slice(0, 5).map((d) => ({ ...d, maxDiscount: maxDiscount(d.discounts) })),
    submittedCount: submitted.length,
    approvedCount: approved.length,
    rejectedCount: submitted.filter((d) => d.status === "REJECTED").length,
    /** Diskon tertinggi yang pernah disetujui untuk customer ini (null bila belum ada). */
    highestApprovedDiscount: approvedMax.length ? Math.max(...approvedMax) : null,
    averageApprovedDiscount: approvedMax.length
      ? Math.round((approvedMax.reduce((s, d) => s + d, 0) / approvedMax.length) * 10) / 10
      : null,
  };
}
