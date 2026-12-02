import type { Prisma } from "@prisma/client";
import type { Tx } from "@/lib/db";

export type AuditEntry = {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  fromStatus?: string | null;
  toStatus?: string | null;
  note?: string | null;
  metadata?: Prisma.InputJsonValue;
};

/**
 * Menulis satu baris audit log. Hanya insert: audit log bersifat append-only.
 * Selalu panggil di dalam transaksi yang sama dengan perubahan datanya.
 */
export async function writeAudit(tx: Tx, entry: AuditEntry): Promise<void> {
  await tx.auditLog.create({ data: entry });
}
