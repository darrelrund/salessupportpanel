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

/** Key counter, mis. "SPH-2026-12". Sequence reset per bulan. */
export function counterKey(type: DocumentType, date: Date): string {
  const { year, month } = periodOf(date);
  return `${type}-${year}-${month}`;
}

/** Format nomor, mis. "SPH/2026/12/0001". */
export function formatDocumentNumber(type: DocumentType, date: Date, seq: number): string {
  if (!Number.isInteger(seq) || seq < 1) throw new Error(`Sequence tidak valid: ${seq}`);
  const { year, month } = periodOf(date);
  return `${type}/${year}/${month}/${String(seq).padStart(4, "0")}`;
}
