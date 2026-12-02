import type { DocumentStatus } from "@prisma/client";

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const dateTime = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
const dateOnly = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "UTC" });

export const formatRupiah = (n: number) => rupiah.format(n);
export const formatDateTime = (d: Date) => dateTime.format(d);
/** Untuk tanggal "YYYY-MM-DD" tanpa jam. */
export const formatDate = (isoDate: string) => dateOnly.format(new Date(`${isoDate}T00:00:00Z`));

export const STATUS_LABELS: Record<DocumentStatus, string> = {
  DRAFT: "Draft",
  IN_REVIEW: "Dalam review",
  RETURNED: "Dikembalikan",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
};

export const STATUS_STYLES: Record<DocumentStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  IN_REVIEW: "bg-blue-100 text-blue-800",
  RETURNED: "bg-amber-100 text-amber-800",
  APPROVED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-red-100 text-red-800",
};

export const ACTION_LABELS: Record<string, string> = {
  USER_LOGIN: "Login",
  DOCUMENT_CREATED: "Dibuat",
  DOCUMENT_UPDATED: "Diubah",
  DOCUMENT_SUBMITTED: "Diajukan",
  DOCUMENT_RESUBMITTED: "Diajukan ulang",
  DOCUMENT_APPROVE: "Disetujui",
  DOCUMENT_REJECT: "Ditolak",
  DOCUMENT_RETURN: "Dikembalikan",
  APPROVE: "Setujui",
  REJECT: "Tolak",
  RETURN: "Kembalikan",
};
