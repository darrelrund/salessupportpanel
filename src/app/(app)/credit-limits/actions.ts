"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { toActionError, type ActionResult } from "@/lib/action-result";
import { createCreditLimitDraft, updateCreditLimitDraft } from "@/modules/credit-limit/service";

export async function saveCreditLimitAction(documentId: string | null, input: unknown): Promise<ActionResult & { id?: string }> {
  try {
    const user = await requireRole("SALES");
    let id = documentId;
    if (id) await updateCreditLimitDraft(user, id, input);
    else id = (await createCreditLimitDraft(user, input)).id;
    revalidatePath("/", "layout");
    return { ok: true, id };
  } catch (e) {
    return toActionError(e);
  }
}
