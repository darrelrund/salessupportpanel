"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { toActionError, type ActionResult } from "@/lib/action-result";
import { createQuotationDraft, updateQuotationDraft } from "@/modules/quotation/service";

export async function saveQuotationAction(
  documentId: string | null,
  input: unknown,
  rfqId?: string | null,
): Promise<ActionResult & { id?: string }> {
  try {
    const user = await requireRole("SSS");
    let id = documentId;
    if (id) {
      await updateQuotationDraft(user, id, input);
    } else {
      id = (await createQuotationDraft(user, input, rfqId)).id;
    }
    revalidatePath("/", "layout");
    return { ok: true, id };
  } catch (e) {
    return toActionError(e);
  }
}
