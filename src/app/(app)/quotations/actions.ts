"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole, requireUser } from "@/lib/auth";
import { actOnDocument } from "@/lib/approval/service";
import { toActionError, type ActionResult } from "@/lib/action-result";
import { createQuotationDraft, submitQuotation, updateQuotationDraft } from "@/modules/quotation/service";

export async function saveQuotationAction(
  documentId: string | null,
  input: unknown,
): Promise<ActionResult & { id?: string }> {
  try {
    const user = await requireRole("SALES");
    let id = documentId;
    if (id) {
      await updateQuotationDraft(user, id, input);
    } else {
      id = (await createQuotationDraft(user, input)).id;
    }
    revalidatePath("/quotations");
    revalidatePath("/tasks");
    return { ok: true, id };
  } catch (e) {
    return toActionError(e);
  }
}

export async function submitQuotationAction(documentId: string): Promise<ActionResult> {
  try {
    const user = await requireRole("SALES");
    await submitQuotation(user, documentId);
    revalidatePath(`/quotations/${documentId}`);
    revalidatePath("/tasks");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

const approvalInput = z.object({
  documentId: z.string().min(1),
  action: z.enum(["APPROVE", "REJECT", "RETURN"]),
  note: z.string().max(2000).optional(),
});

export async function approvalAction(raw: unknown): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const input = approvalInput.parse(raw);
    // Cek peran, step aktif, dan catatan wajib dilakukan di approval engine (server).
    await actOnDocument(input.documentId, input.action, user, input.note);
    revalidatePath(`/quotations/${input.documentId}`);
    revalidatePath("/tasks");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}
