import type { DocumentType } from "@prisma/client";

/** Zona waktu bisnis untuk menentukan bulan/tahun penomoran. */
export const BUSINESS_TIME_ZONE = "Asia/Jakarta";

export function periodOf(date: Date): { year: string; month: string } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: BUSINESS_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  if (!year || !month) throw new Error("Gagal menentukan periode penomoran");
  return { year, month };
}

/** Seri penomoran: setiap jenis dokumen approval, ditambah RFQ (permintaan penawaran). */
export type NumberSeries = DocumentType | "RFQ";

/** Prefix nomor per seri. Tambahkan entri saat menambah DocumentType baru. */
export const DOCUMENT_PREFIX: Record<NumberSeries, string> = {
  QUOTATION: "QUO",
  CREDIT_LIMIT: "CL",
  CUSTOMER_REGISTRATION: "REG",
  PURCHASE_ORDER: "POA",
  RFQ: "RFQ",
  PARCEL_LIST: "PCL",
  MINMAX_MONITORING: "MON",
  GOODS_REQUEST: "PPB",
  MINMAX_STOCK_REQUEST: "MM",
  STOCK_MOVEMENT: "PPR",
  TECH_SUPPORT: "DT",
  TRIAL_REPORT: "TRL",
};

/** Key counter, mis. "QUO-2026-12". Sequence reset per bulan. */
export function counterKey(type: NumberSeries, date: Date): string {
  const { year, month } = periodOf(date);
  return `${DOCUMENT_PREFIX[type]}-${year}-${month}`;
}

/** Format nomor, mis. "QUO/2026/12/0001". */
export function formatDocumentNumber(type: NumberSeries, date: Date, seq: number): string {
  if (!Number.isInteger(seq) || seq < 1) throw new Error(`Sequence tidak valid: ${seq}`);
  const { year, month } = periodOf(date);
  return `${DOCUMENT_PREFIX[type]}/${year}/${month}/${String(seq).padStart(4, "0")}`;
}
