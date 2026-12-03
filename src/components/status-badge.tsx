import type { DocumentStatus, DocumentType, Role } from "@prisma/client";
import { statusPill } from "@/lib/documents/status";

/** Status dokumen. Saat dalam review, sebutkan peran yang ditunggu; setelah disetujui, tahap kirim/arsip. */
export function StatusBadge({
  status,
  waitingFor,
  type,
  sentAt,
  archivedAt,
}: {
  status: DocumentStatus;
  waitingFor?: Role | null;
  type?: DocumentType;
  sentAt?: Date | null;
  archivedAt?: Date | null;
}) {
  const { label, className } = statusPill({ status, currentRole: waitingFor, type, sentAt, archivedAt });
  return <span className={`pill ${className}`}>{label}</span>;
}
