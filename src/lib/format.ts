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
  DRAFT: "",
  IN_REVIEW: "pill-warn",
  RETURNED: "pill-bad",
  APPROVED: "pill-acc",
  REJECTED: "pill-bad",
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
  DOCUMENT_SENT: "Ditandai terkirim",
  DOCUMENT_ARCHIVED: "Ditandai tersimpan",
  RFQ_CREATED: "RFQ dibuat",
  RFQ_ACCEPTED: "RFQ diterima SSS",
  RFQ_QUOTED: "Quotation dibuat dari RFQ",
  RFQ_CANCELLED: "RFQ dibatalkan",
  RFQ_REPLIED: "Dibalas ke Sales",
  RFQ_CUSTOMER_LINKED: "Dihubungkan ke customer Odoo",
  FORM_SECTION_FILLED: "Bagian formulir diisi",
  RFQ_REGISTRATION_CREATED: "Pendaftaran customer dibuat",
  ATTACHMENT_ADDED: "Lampiran ditambahkan",
  ATTACHMENT_REPLACED: "Lampiran diganti",
  ATTACHMENT_REMOVED: "Lampiran dihapus",
  APPROVE: "Setujui",
  REJECT: "Tolak",
  RETURN: "Kembalikan",
};

/** Tanggal hari ini di WIB, format YYYY-MM-DD (untuk default input date). */
export const todayIsoJakarta = (now: Date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
