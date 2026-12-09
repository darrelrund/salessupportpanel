"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { actOnDocument } from "@/lib/approval/service";
import { completeFollowup } from "@/lib/documents/service";
import { prisma } from "@/lib/db";
import { UserFacingError } from "@/lib/errors";
import { toActionError, type ActionResult } from "@/lib/action-result";
import { submitQuotation } from "@/modules/quotation/service";
import { submitCreditLimit } from "@/modules/credit-limit/service";
import { submitRegistration } from "@/modules/customer-registration/service";
import { submitPurchaseOrder } from "@/modules/purchase-order/service";
import { isFormType } from "@/modules/forms/definitions";
import { formApprovalPrepare, submitForm } from "@/modules/forms/service";

const approvalInput = z.object({
  documentId: z.string().min(1),
  action: z.enum(["APPROVE", "REJECT", "RETURN"]),
  note: z.string().max(2000).optional(),
  /** Isian bagian approver (formulir), dicek di server saat Setujui. */
  section: z.record(z.string(), z.unknown()).optional(),
});

/** Setujui / Tolak / Kembalikan untuk semua jenis dokumen. Cek peran, step, dan catatan wajib ada di engine (server). */
export async function approvalAction(raw: unknown): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const input = approvalInput.parse(raw);
    await actOnDocument(input.documentId, input.action, user, input.note, formApprovalPrepare(user, input.section));
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

/** Ajukan / ajukan ulang. Jalur approval dihitung ulang oleh modul dokumennya di server. */
export async function submitDocumentAction(documentId: string): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const doc = await prisma.document.findUnique({ where: { id: documentId }, select: { type: true } });
    if (!doc) throw new UserFacingError("Dokumen tidak ditemukan.");
    switch (doc.type) {
      case "QUOTATION":
        await submitQuotation(user, documentId);
        break;
      case "CREDIT_LIMIT":
        await submitCreditLimit(user, documentId);
        break;
      case "CUSTOMER_REGISTRATION":
        await submitRegistration(user, documentId);
        break;
      case "PURCHASE_ORDER":
        await submitPurchaseOrder(user, documentId);
        break;
      default:
        if (!isFormType(doc.type)) throw new UserFacingError("Jenis dokumen tidak dikenal.");
        await submitForm(user, documentId);
    }
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

const followupInput = z.object({
  documentId: z.string().min(1),
  step: z.enum(["SEND", "ARCHIVE"]),
  note: z.string().max(2000).optional(),
});

/** Langkah manual setelah approval: tandai terkirim / tersimpan. */
export async function followupAction(raw: unknown): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const input = followupInput.parse(raw);
    await completeFollowup(user, input.documentId, input.step, input.note);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}
