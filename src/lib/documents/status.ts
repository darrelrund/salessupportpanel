import type { DocumentStatus, DocumentType, Role } from "@prisma/client";
import { STATUS_LABELS, STATUS_STYLES } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/roles";
import { lifecycleLabel } from "./registry";

export type StatusDoc = {
  status: DocumentStatus;
  currentRole?: Role | null;
  type?: DocumentType;
  sentAt?: Date | null;
  archivedAt?: Date | null;
};

/** Label + kelas pill status dokumen, termasuk tahap setelah approval (Terkirim / Diarsipkan). */
export function statusPill(doc: StatusDoc): { label: string; className: string } {
  if (doc.status === "IN_REVIEW" && doc.currentRole) {
    return { label: `Menunggu ${ROLE_LABELS[doc.currentRole]}`, className: STATUS_STYLES.IN_REVIEW };
  }
  if (doc.type) {
    const stage = lifecycleLabel({
      type: doc.type,
      status: doc.status,
      sentAt: doc.sentAt ?? null,
      archivedAt: doc.archivedAt ?? null,
    });
    if (stage) return { label: stage, className: "pill-info" };
  }
  return { label: STATUS_LABELS[doc.status], className: STATUS_STYLES[doc.status] };
}
