"use server";

import { revalidatePath } from "next/cache";
import { requireRole, requireUser } from "@/lib/auth";
import { toActionError, type ActionResult } from "@/lib/action-result";
import { acceptRfq, cancelRfq, createRfq, linkRfqCustomer, sendRfqReply } from "@/modules/rfq/service";

export async function createRfqAction(input: unknown): Promise<ActionResult & { id?: string }> {
  try {
    const user = await requireRole("SALES");
    const rfq = await createRfq(user, input);
    revalidatePath("/", "layout");
    return { ok: true, id: rfq.id };
  } catch (e) {
    return toActionError(e);
  }
}

export async function acceptRfqAction(rfqId: string): Promise<ActionResult> {
  try {
    const user = await requireRole("SSS");
    await acceptRfq(user, rfqId);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

export async function cancelRfqAction(rfqId: string, reason: string): Promise<ActionResult> {
  try {
    const user = await requireUser();
    await cancelRfq(user, rfqId, reason);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

/** "Terima & balas" (RFQ baru) atau balasan berikutnya ke Sales, dari template yang bisa diedit. */
export async function sendRfqReplyAction(rfqId: string, template: string, body: string): Promise<ActionResult & { accepted?: boolean }> {
  try {
    const user = await requireRole("SSS");
    const res = await sendRfqReply(user, rfqId, { template, body });
    revalidatePath("/", "layout");
    return { ok: true, accepted: res.accepted };
  } catch (e) {
    return toActionError(e);
  }
}

/** RFQ customer baru → hubungkan ke customer Odoo (setelah terdaftar). */
export async function linkRfqCustomerAction(rfqId: string, customerId: string): Promise<ActionResult> {
  try {
    const user = await requireRole("SSS");
    await linkRfqCustomer(user, rfqId, customerId);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}
