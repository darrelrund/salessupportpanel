"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { toActionError, type ActionResult } from "@/lib/action-result";
import { createPurchaseOrderDraft, updatePurchaseOrderDraft } from "@/modules/purchase-order/service";

export async function savePurchaseOrderAction(documentId: string | null, input: unknown): Promise<ActionResult & { id?: string }> {
  try {
    const user = await requireRole("SSS");
    let id = documentId;
    if (id) await updatePurchaseOrderDraft(user, id, input);
    else id = (await createPurchaseOrderDraft(user, input)).id;
    revalidatePath("/", "layout");
    return { ok: true, id };
  } catch (e) {
    return toActionError(e);
  }
}
