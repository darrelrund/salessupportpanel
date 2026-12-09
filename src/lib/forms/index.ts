import type { DocumentType, Role } from "@prisma/client";
import { z } from "zod";
import { UserFacingError } from "@/lib/errors";
import { PACKAGING_CODES } from "@/modules/quotation/pricing";

/**
 * Mesin formulir deklaratif (Tahap B). Satu definisi per formulir (src/modules/forms/definitions): field header,
 * tabel baris, bagian yang diisi approver di langkahnya, jalur approval, dan tanda (peringatan).
 * Murni (tanpa I/O) supaya dipakai sama di form (client), server, dan unit test.
 * Tanda hanya MENANDAI; tidak ada aksi otomatis. Jalur dihitung saat diajukan lalu disimpan di Document.chain.
 */

export type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "money"
  | "date"
  | "month"
  | "select"
  | "customer"
  | "product"
  | "packaging";

export type Values = Record<string, unknown>;
export type Row = Values;

export type FieldDef = {
  key: string;
  label: string;
  type: FieldType;
  /** Wajib saat diajukan / saat bagian disetujui. Fungsi: wajib bersyarat (mis. kemasan tujuan bila Repacking). */
  required?: boolean | ((ctx: { fields: Values; row?: Row }) => boolean);
  options?: readonly string[];
  placeholder?: string;
  hint?: string;
  /** Lebar di grid 3 kolom (header). */
  span?: 1 | 2 | 3;
  /** Untuk `packaging`: kolom produk di baris yang sama. */
  productKey?: string;
};

export type TableDef = { key: string; label: string; columns: readonly FieldDef[]; minRows: number; maxRows?: number };

export type SectionDef = {
  key: string;
  title: string;
  /** Peran yang mengisi bagian ini saat langkahnya (wajib lengkap untuk Setujui). */
  fillBy: Role;
  fields: readonly FieldDef[];
  hint?: string;
  /** Isi awal saran (bisa diubah approver), mis. due date = diajukan + 7 hari kerja. */
  defaults?: (ctx: { data: FormData; submittedAt: Date | null }) => Values;
};

export type FormFlag = { tone: "warn" | "bad" | "info"; text: string };

/** Data formulir yang disimpan di Document.data. */
export type FormData = {
  fields: Values;
  tables: Record<string, Row[]>;
  /** Bagian approver yang sudah diisi (nilai terakhir; riwayat di audit log). */
  sections: Record<string, { values: Values; byName: string; at: string }>;
  /** Nama customer / produk dari Odoo saat disimpan, untuk tampilan. */
  lookup: { customers: Record<string, { name: string; city: string }>; products: Record<string, { code: string; name: string }> };
};

export type FormDef = {
  type: DocumentType;
  /** Slug URL, mis. "pcl" → /forms/pcl. */
  code: string;
  formNumber: string;
  title: string;
  description: string;
  sop: string;
  creatorRoles: readonly Role[];
  /** Ringkasan jalur untuk tampilan (jalur sebenarnya dari `chain`). */
  chainLabel: string;
  fields: readonly FieldDef[];
  tables: readonly TableDef[];
  sections: readonly SectionDef[];
  chain: (data: Pick<FormData, "fields" | "tables">) => Role[];
  /** Judul dokumen (daftar, pencarian). */
  titleOf: (data: FormData) => string;
  /** Tanda untuk pembuat & approver; `submittedAt` null = belum diajukan (pakai waktu sekarang). */
  flags?: (data: Pick<FormData, "fields" | "tables">, ctx: { submittedAt: Date | null; now: Date }) => FormFlag[];
  /** Kekurangan tambahan di luar field wajib. */
  extraGaps?: (data: Pick<FormData, "fields" | "tables">) => string[];
  /** Kolom ringkas di halaman daftar. */
  listColumns?: readonly { label: string; value: (data: FormData) => string; num?: boolean }[];
};

export const isEmpty = (v: unknown) => v === undefined || v === null || (typeof v === "string" && v.trim() === "");

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;

function innerSchema(f: FieldDef) {
  switch (f.type) {
    case "number":
    case "money":
      return z.coerce.number({ message: `${f.label}: harus angka` }).refine(Number.isFinite, `${f.label}: harus angka`).pipe(z.number().min(0, `${f.label}: tidak boleh negatif`).max(1e13, `${f.label}: terlalu besar`));
    case "date":
      return z.string().regex(DATE_RE, `${f.label}: tanggal tidak valid`);
    case "month":
      return z.string().regex(MONTH_RE, `${f.label}: bulan tidak valid`);
    case "select":
      return z.enum((f.options ?? []) as [string, ...string[]], { message: `${f.label}: pilihan tidak valid` });
    case "packaging":
      return z.enum(PACKAGING_CODES, { message: `${f.label}: kemasan tidak valid` });
    case "textarea":
      return z.string({ message: `${f.label}: harus teks` }).trim().max(2000, `${f.label}: maksimal 2000 karakter`);
    default:
      return z.string({ message: `${f.label}: harus teks` }).trim().max(300, `${f.label}: maksimal 300 karakter`);
  }
}

/** Schema Zod satu nilai: draf boleh kosong (→ ""), format dicek bila terisi, pesan error per field. */
function valueSchema(f: FieldDef) {
  const inner = innerSchema(f);
  return z.unknown().transform((v, ctx): unknown => {
    if (isEmpty(v)) return "";
    const r = inner.safeParse(v);
    if (r.success) return r.data;
    ctx.addIssue({ code: "custom", message: r.error.issues[0]?.message ?? `${f.label}: tidak valid` });
    return z.NEVER;
  });
}

export function valuesSchema(fields: readonly FieldDef[]) {
  return z.object(Object.fromEntries(fields.map((f) => [f.key, valueSchema(f)]))).strip();
}

/** Input form (draf): field header + tabel. Bagian approver tidak diisi lewat sini. */
export function formInputSchema(def: FormDef) {
  return z.object({
    fields: valuesSchema(def.fields).default({}),
    tables: z
      .object(Object.fromEntries(def.tables.map((t) => [t.key, z.array(valuesSchema(t.columns)).max(t.maxRows ?? 200, `${t.label}: maksimal ${t.maxRows ?? 200} baris`).default([])])))
      .default({}),
  });
}

const isRequired = (f: FieldDef, ctx: { fields: Values; row?: Row }) => (typeof f.required === "function" ? f.required(ctx) : !!f.required);

/** Kekurangan yang memblokir pengajuan. Kosong = siap diajukan. */
export function formGaps(def: FormDef, data: Pick<FormData, "fields" | "tables">): string[] {
  const gaps: string[] = [];
  for (const f of def.fields) if (isRequired(f, { fields: data.fields }) && isEmpty(data.fields[f.key])) gaps.push(f.label);
  for (const t of def.tables) {
    const rows = data.tables[t.key] ?? [];
    if (rows.length < t.minRows) gaps.push(`${t.label}: minimal ${t.minRows} baris`);
    rows.forEach((row, i) => {
      const missing = t.columns.filter((c) => isRequired(c, { fields: data.fields, row }) && isEmpty(row[c.key])).map((c) => c.label);
      if (missing.length) gaps.push(`${t.label} baris ${i + 1}: ${missing.join(", ")}`);
    });
  }
  return [...gaps, ...(def.extraGaps?.(data) ?? [])];
}

/** Bagian yang diisi peran ini (langkah aktif), bila ada. */
export const sectionFor = (def: FormDef, role: Role | null | undefined) => (role ? def.sections.find((s) => s.fillBy === role) : undefined);

/** Validasi isian bagian approver saat Setujui: format + field wajib. Melempar pesan untuk pengguna. */
export function parseSectionValues(section: SectionDef, raw: unknown): Values {
  const parsed = valuesSchema(section.fields).safeParse(raw ?? {});
  if (!parsed.success) throw new FormError(parsed.error.issues[0]?.message ?? "Isian tidak valid.");
  const missing = section.fields.filter((f) => isRequired(f, { fields: parsed.data }) && isEmpty(parsed.data[f.key])).map((f) => f.label);
  if (missing.length) throw new FormError(`Lengkapi ${section.title} sebelum menyetujui: ${missing.join(", ")}.`);
  return parsed.data;
}

export class FormError extends UserFacingError {
  constructor(message: string) {
    super(message);
    this.name = "FormError";
  }
}

/** Data formulir dari JSON (dokumen lama / kosong aman). */
export function parseFormData(json: unknown): FormData {
  const d = (json ?? {}) as Partial<FormData>;
  return {
    fields: d.fields ?? {},
    tables: d.tables ?? {},
    sections: d.sections ?? {},
    lookup: { customers: d.lookup?.customers ?? {}, products: d.lookup?.products ?? {} },
  };
}

/** Selisih hari kalender (b − a) dari tanggal ISO (YYYY-MM-DD). */
export function daysBetween(aIso: string, bIso: string): number {
  return Math.round((Date.parse(`${bIso}T00:00:00Z`) - Date.parse(`${aIso}T00:00:00Z`)) / 86_400_000);
}

export const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);
export const str = (v: unknown) => (typeof v === "string" ? v : v === undefined || v === null ? "" : String(v));
