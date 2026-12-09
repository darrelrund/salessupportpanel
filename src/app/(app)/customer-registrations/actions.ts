"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { toActionError, type ActionResult } from "@/lib/action-result";
import {
  removeRegistrationAttachment,
  saveRegistrationAttachment,
  type AttachmentMeta,
} from "@/modules/customer-registration/attachments";
import { createRegistrationDraft, updateRegistrationDraft } from "@/modules/customer-registration/service";

export async function saveRegistrationAction(
  documentId: string | null,
  input: unknown,
  rfqId?: string | null,
): Promise<ActionResult & { id?: string }> {
  try {
    const user = await requireRole("SSS");
    let id = documentId;
    if (id) await updateRegistrationDraft(user, id, input);
    else id = (await createRegistrationDraft(user, input, rfqId)).id;
    revalidatePath("/", "layout");
    return { ok: true, id };
  } catch (e) {
    return toActionError(e);
  }
}

export async function uploadRegistrationAttachmentAction(
  documentId: string,
  formData: FormData,
): Promise<ActionResult & { attachment?: AttachmentMeta }> {
  try {
    const user = await requireRole("SSS");
    const file = formData.get("file");
    if (!(file instanceof File)) return { ok: false, error: "File tidak ditemukan." };
    const attachment = await saveRegistrationAttachment(user, documentId, formData.get("kind"), {
      name: file.name,
      bytes: new Uint8Array(await file.arrayBuffer()),
    });
    revalidatePath(`/customer-registrations/${documentId}`);
    return { ok: true, attachment };
  } catch (e) {
    return toActionError(e);
  }
}

export async function removeRegistrationAttachmentAction(attachmentId: string): Promise<ActionResult> {
  try {
    const user = await requireRole("SSS");
    await removeRegistrationAttachment(user, attachmentId);
    revalidatePath("/customer-registrations", "layout");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}
