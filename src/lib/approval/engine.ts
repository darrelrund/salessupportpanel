import type { ApprovalAction, DocumentStatus, DocumentType, Role } from "@prisma/client";
import { UserFacingError } from "@/lib/errors";
import { ROLE_LABELS } from "@/lib/roles";

/**
 * Approval engine: fungsi murni tanpa akses DB, supaya mudah dites.
 *
 * Aturan (lihat CLAUDE.md):
 * - Aksi hanya APPROVE / REJECT / RETURN.
 * - Catatan wajib untuk REJECT dan RETURN.
 * - Tidak ada auto-approve: setiap step di `chain` butuh aksi manual dari peran yang tepat.
 * - Pengaju tidak boleh bertindak atas dokumennya sendiri.
 * - Sign-for (lihat `signForRoles`): peran pengganti boleh menindak step tertentu atas nama peran yang dituju.
 *   Tetap manual oleh orangnya sendiri dan tercatat sebagai sign-for; bukan approval otomatis.
 *
 * Jalur (`chain`) ditentukan modul dokumen saat diajukan (mis. Quotation rutin vs Quotation khusus)
 * dan disimpan di dokumen, sehingga tidak berubah selama proses approval berjalan.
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
  chain: Role[];
  currentStep: number;
  createdById: string;
};

export type Actor = { id: string; role: Role };

export type TransitionResult = {
  status: DocumentStatus;
  currentStep: number;
  currentRole: Role | null;
  /** Step yang baru saja ditindak (untuk riwayat approval). */
  actedStep: number;
  requiredRole: Role;
  /** True bila ditindak peran pengganti (sign-for), bukan peran yang dituju step. */
  signFor: boolean;
};

export const NOTE_REQUIRED_ACTIONS: readonly ApprovalAction[] = ["REJECT", "RETURN"];

export function stepLabel(role: Role): string {
  return `Approval ${ROLE_LABELS[role]}`;
}

export function normalizeNote(note: string | null | undefined): string | null {
  const trimmed = note?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Peran yang boleh sign-for step aktif (spesifikasi prototipe "Sign-for LB", disetujui user Des 2026):
 * Quotation rutin (jalur hanya Leader Bisnis) boleh ditindak Leader SS saat Leader Bisnis di site.
 * Diturunkan dari jenis + jalur yang tersimpan di dokumen, jadi tidak berubah di tengah proses.
 */
export function signForRoles(doc: Pick<DocState, "type" | "chain" | "currentStep">): Role[] {
  const routineQuotation = doc.type === "QUOTATION" && doc.chain.length === 1 && doc.chain[0] === "LEADER_BISNIS";
  return routineQuotation && doc.currentStep === 0 ? ["LEADER_SS"] : [];
}

/** True bila aktor menindak step aktif sebagai pengganti (sign-for). */
export function isSignFor(doc: DocState, actor: Actor): boolean {
  return doc.chain[doc.currentStep] !== actor.role && signForRoles(doc).includes(actor.role);
}

export function canAct(doc: DocState, actor: Actor): boolean {
  if (doc.status !== "IN_REVIEW") return false;
  if (doc.createdById === actor.id) return false;
  return doc.chain[doc.currentStep] === actor.role || isSignFor(doc, actor);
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
  const required = doc.chain[doc.currentStep];
  if (!required) throw new ApprovalError("Step approval tidak valid.");

  if (doc.createdById === actor.id) {
    throw new ApprovalError("Pengaju tidak boleh menindak dokumennya sendiri.");
  }
  const signFor = isSignFor(doc, actor);
  if (required !== actor.role && !signFor) {
    throw new ApprovalError(`Step ini harus ditindak oleh ${ROLE_LABELS[required]}.`);
  }

  const note = normalizeNote(rawNote);
  if (NOTE_REQUIRED_ACTIONS.includes(action) && !note) {
    throw new ApprovalError("Catatan wajib diisi untuk Tolak atau Kembalikan.");
  }

  const base = { actedStep: doc.currentStep, requiredRole: required, signFor };
  switch (action) {
    case "APPROVE": {
      const next = doc.currentStep + 1;
      const nextRole = doc.chain[next];
      return nextRole
        ? { ...base, status: "IN_REVIEW", currentStep: next, currentRole: nextRole }
        : { ...base, status: "APPROVED", currentStep: doc.currentStep, currentRole: null };
    }
    case "REJECT":
      return { ...base, status: "REJECTED", currentStep: doc.currentStep, currentRole: null };
    case "RETURN":
      return { ...base, status: "RETURNED", currentStep: 0, currentRole: null };
    default: {
      const exhaustive: never = action;
      throw new ApprovalError(`Aksi tidak dikenal: ${String(exhaustive)}`);
    }
  }
}

/**
 * Pengaju mengajukan draft, atau mengajukan ulang setelah dikembalikan.
 * `chain` dihitung ulang oleh modul dokumen setiap kali diajukan. Selalu mulai dari step 0.
 */
export function submit(
  doc: Pick<DocState, "status" | "createdById">,
  actor: Actor,
  chain: Role[],
): { status: DocumentStatus; chain: Role[]; currentStep: number; currentRole: Role } {
  if (doc.createdById !== actor.id) {
    throw new ApprovalError("Hanya pengaju yang dapat mengajukan dokumen ini.");
  }
  if (doc.status !== "DRAFT" && doc.status !== "RETURNED") {
    throw new ApprovalError("Hanya draft atau dokumen yang dikembalikan yang dapat diajukan.");
  }
  const first = chain[0];
  if (!first) throw new ApprovalError("Jalur approval kosong. Dokumen tidak boleh lolos tanpa approval.");
  if (chain.includes(actor.role)) {
    throw new ApprovalError("Pengaju tidak boleh berada di jalur approval dokumennya sendiri.");
  }
  return { status: "IN_REVIEW", chain: [...chain], currentStep: 0, currentRole: first };
}

export function isEditableBy(doc: Pick<DocState, "status" | "createdById">, actor: Actor): boolean {
  return doc.createdById === actor.id && (doc.status === "DRAFT" || doc.status === "RETURNED");
}
