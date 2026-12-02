import type { ApprovalAction, DocumentStatus, DocumentType, Role } from "@prisma/client";
import { UserFacingError } from "@/lib/errors";
import { getFlow } from "./flows";

/**
 * Approval engine: fungsi murni tanpa akses DB, supaya mudah dites.
 *
 * Aturan (lihat CLAUDE.md):
 * - Aksi hanya APPROVE / REJECT / RETURN.
 * - Catatan wajib untuk REJECT dan RETURN.
 * - Tidak ada auto-approve: setiap step butuh aksi manual dari peran yang tepat.
 * - Pengaju tidak boleh bertindak atas dokumennya sendiri.
 */

export class ApprovalError extends UserFacingError {
  constructor(message: string) {
    super(message);
    this.name = "ApprovalError";
  }
}

export type DocState = {
  type: DocumentType;
  status: DocumentStatus;
  currentStep: number;
  createdById: string;
};

export type Actor = { id: string; role: Role };

export type TransitionResult = {
  status: DocumentStatus;
  currentStep: number;
  /** Step yang baru saja ditindak (untuk riwayat approval). */
  actedStep: number;
  requiredRole: Role;
};

export const NOTE_REQUIRED_ACTIONS: readonly ApprovalAction[] = ["REJECT", "RETURN"];

export function normalizeNote(note: string | null | undefined): string | null {
  const trimmed = note?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

export function canAct(doc: DocState, actor: Actor): boolean {
  if (doc.status !== "IN_REVIEW") return false;
  if (doc.createdById === actor.id) return false;
  return getFlow(doc.type)[doc.currentStep]?.role === actor.role;
}

export function transition(
  doc: DocState,
  action: ApprovalAction,
  actor: Actor,
  rawNote?: string | null,
): TransitionResult {
  if (doc.status !== "IN_REVIEW") {
    throw new ApprovalError("Dokumen tidak sedang dalam proses approval.");
  }
  const flow = getFlow(doc.type);
  const step = flow[doc.currentStep];
  if (!step) throw new ApprovalError("Step approval tidak valid.");

  if (doc.createdById === actor.id) {
    throw new ApprovalError("Pengaju tidak boleh menindak dokumennya sendiri.");
  }
  if (step.role !== actor.role) {
    throw new ApprovalError(`Step ini harus ditindak oleh ${step.label}.`);
  }

  const note = normalizeNote(rawNote);
  if (NOTE_REQUIRED_ACTIONS.includes(action) && !note) {
    throw new ApprovalError("Catatan wajib diisi untuk Tolak atau Kembalikan.");
  }

  const base = { actedStep: doc.currentStep, requiredRole: step.role };
  switch (action) {
    case "APPROVE": {
      const next = doc.currentStep + 1;
      return next < flow.length
        ? { ...base, status: "IN_REVIEW", currentStep: next }
        : { ...base, status: "APPROVED", currentStep: doc.currentStep };
    }
    case "REJECT":
      return { ...base, status: "REJECTED", currentStep: doc.currentStep };
    case "RETURN":
      return { ...base, status: "RETURNED", currentStep: 0 };
    default: {
      const exhaustive: never = action;
      throw new ApprovalError(`Aksi tidak dikenal: ${String(exhaustive)}`);
    }
  }
}

/** Pengaju mengajukan draft, atau mengajukan ulang setelah dikembalikan. Selalu mulai dari step 0. */
export function submit(doc: DocState, actor: Actor): { status: DocumentStatus; currentStep: number } {
  if (doc.createdById !== actor.id) {
    throw new ApprovalError("Hanya pengaju yang dapat mengajukan dokumen ini.");
  }
  if (doc.status !== "DRAFT" && doc.status !== "RETURNED") {
    throw new ApprovalError("Hanya draft atau dokumen yang dikembalikan yang dapat diajukan.");
  }
  return { status: "IN_REVIEW", currentStep: 0 };
}

export function isEditableBy(doc: DocState, actor: Actor): boolean {
  return doc.createdById === actor.id && (doc.status === "DRAFT" || doc.status === "RETURNED");
}
