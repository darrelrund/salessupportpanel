"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { toActionError, type ActionResult } from "@/lib/action-result";
import { createFormDraft, updateFormDraft } from "@/modules/forms/service";

/** Simpan draf formulir (baru / ubah). Hak pembuat & isian dicek di server. */
export async function saveFormAction(code: string, documentId: string | null, input: unknown): Promise<ActionResult & { id?: string }> {
  try {
    const user = await requireUser();
    let id = documentId;
    if (id) await updateFormDraft(user, code, id, input);
    else id = (await createFormDraft(user, code, input)).id;
    revalidatePath("/", "layout");
    return { ok: true, id };
  } catch (e) {
    return toActionError(e);
  }
}
