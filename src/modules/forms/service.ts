import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { Actor } from "@/lib/approval/engine";
import type { ApprovalPrepare } from "@/lib/approval/service";
import { createDraftDocument, loadDocumentOfType, submitDocumentTx, updateDraftDocument } from "@/lib/documents/service";
import {
  FormError,
  formGaps,
  formInputSchema,
  isEmpty,
  parseFormData,
  parseSectionValues,
  sectionFor,
  str,
  type FieldDef,
  type FormData,
  type FormDef,
  type Values,
} from "@/lib/forms";
import { getOdooAdapter, type OdooAdapter, type PackagingCode } from "@/lib/odoo";
import { PACKAGING_LABELS } from "@/modules/quotation/pricing";
import { formByCode, formByType } from "./definitions";

export function requireForm(code: string): FormDef {
  const def = formByCode(code);
  if (!def) throw new FormError("Formulir tidak dikenal.");
  return def;
}

/**
 * Validasi input formulir (draf) + cek customer / produk / kemasan ke Odoo, lalu simpan nama untuk tampilan.
 * Bagian approver dipertahankan dari data lama (diisi lewat approval, bukan lewat form pembuat).
 */
export async function buildFormData(def: FormDef, raw: unknown, existing?: FormData, odoo: OdooAdapter = getOdooAdapter()): Promise<FormData> {
  const parsed = formInputSchema(def).safeParse(raw);
  if (!parsed.success) throw new FormError(parsed.error.issues[0]?.message ?? "Isian formulir tidak valid.");
  const fields = parsed.data.fields as Values;
  const tables = parsed.data.tables as Record<string, Values[]>;
  const lookup: FormData["lookup"] = { customers: {}, products: {} };

  async function check(f: FieldDef, value: unknown, row: Values | undefined, where: string) {
    if (isEmpty(value)) return;
    const id = str(value);
    if (f.type === "customer") {
      const c = await odoo.getCustomer(id);
      if (!c) throw new FormError(`${where}${f.label}: customer tidak ditemukan di Odoo.`);
      lookup.customers[c.id] = { name: c.name, city: c.city };
    } else if (f.type === "product") {
      const p = await odoo.getProduct(id);
      if (!p) throw new FormError(`${where}${f.label}: produk tidak ditemukan di Odoo.`);
      lookup.products[p.id] = { code: p.code, name: p.name };
    } else if (f.type === "packaging" && f.productKey && row && !isEmpty(row[f.productKey])) {
      const p = await odoo.getProduct(str(row[f.productKey]));
      if (p && !p.packagings.includes(id as PackagingCode)) {
        throw new FormError(`${where}${p.name} tidak tersedia dalam kemasan ${PACKAGING_LABELS[id as PackagingCode]}.`);
      }
    }
  }

  for (const f of def.fields) await check(f, fields[f.key], undefined, "");
  for (const t of def.tables) {
    const list = tables[t.key] ?? [];
    for (const [i, row] of list.entries()) for (const c of t.columns) await check(c, row[c.key], row, `${t.label} baris ${i + 1}: `);
  }
  return { fields, tables, sections: existing?.sections ?? {}, lookup };
}

export async function createFormDraft(actor: Actor, code: string, raw: unknown) {
  const def = requireForm(code);
  if (!def.creatorRoles.includes(actor.role)) throw new FormError(`${def.title} tidak dibuat oleh peran Anda.`);
  const data = await buildFormData(def, raw);
  return createDraftDocument(actor, def.type, def.titleOf(data), data as unknown as Prisma.InputJsonValue);
}

export async function updateFormDraft(actor: Actor, code: string, documentId: string, raw: unknown) {
  const def = requireForm(code);
  const existing = await loadDocumentOfType(documentId, def.type);
  const data = await buildFormData(def, raw, parseFormData(existing.data));
  return updateDraftDocument(actor, documentId, def.type, def.titleOf(data), data as unknown as Prisma.InputJsonValue);
}

/** Ajukan formulir: field wajib lengkap, jalur dihitung dari isi (disimpan di dokumen), tanda dicatat di audit. */
export async function submitForm(actor: Actor, documentId: string) {
  const doc = await prisma.document.findUnique({ where: { id: documentId }, select: { type: true } });
  const def = doc && formByType(doc.type);
  if (!def) throw new FormError("Formulir tidak ditemukan.");
  const existing = await loadDocumentOfType(documentId, def.type);
  const data = parseFormData(existing.data);
  const gaps = formGaps(def, data);
  if (gaps.length > 0) throw new FormError(`Belum lengkap: ${gaps.join("; ")}.`);
  const flags = def.flags?.({ ...data }, { submittedAt: null, now: new Date() }) ?? [];
  return prisma.$transaction(async (tx) => {
    const fresh = await tx.document.findUnique({ where: { id: documentId } });
    if (!fresh) throw new FormError("Formulir tidak ditemukan.");
    return submitDocumentTx(tx, fresh, actor, def.chain(data), {
      title: def.titleOf(data),
      data: data as unknown as Prisma.InputJsonValue,
      auditMeta: flags.length ? { flags: flags.map((f) => f.text) } : undefined,
    });
  });
}

/**
 * Hook approval formulir: bila langkah aktif punya bagian approver, Setujui wajib menyertakan isian lengkap
 * (Tolak / Kembalikan tidak). Isian disimpan di data dokumen dalam transaksi yang sama + audit FORM_SECTION_FILLED.
 */
export function formApprovalPrepare(actor: { name: string }, rawSection: unknown): ApprovalPrepare {
  return (doc, result, action) => {
    const def = formByType(doc.type);
    if (!def || action !== "APPROVE") return;
    const section = sectionFor(def, result.requiredRole);
    if (!section) return;
    const values = parseSectionValues(section, rawSection);
    const data = parseFormData(doc.data);
    data.sections[section.key] = { values, byName: actor.name, at: new Date().toISOString() };
    return {
      data: data as unknown as Prisma.InputJsonValue,
      audit: { action: "FORM_SECTION_FILLED", note: `${section.title} diisi`, metadata: { section: section.key, values } },
    };
  };
}
