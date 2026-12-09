"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveFormAction } from "@/app/(app)/forms/actions";
import { formGaps, isEmpty, type FieldDef, type Values } from "@/lib/forms";
import { ROLE_LABELS } from "@/lib/roles";
import { formByCode } from "@/modules/forms/definitions";
import type { FormOptions } from "@/modules/forms/queries";
import { FormInput } from "./form-input";

type StrValues = Record<string, string>;
const toStr = (v: Values = {}): StrValues => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === null || x === undefined ? "" : String(x)]));
const SPAN = { 1: "", 2: "md:col-span-2", 3: "md:col-span-3" } as const;

/**
 * Form generik untuk formulir online (draf pembuat). Kekurangan & tanda dihitung langsung (definisi yang sama dengan
 * server); draf boleh belum lengkap, pengajuan dicek ulang di server.
 */
export function FormRenderer({
  code,
  options,
  documentId,
  initial,
}: {
  code: string;
  options: FormOptions;
  documentId?: string;
  initial?: { fields: Values; tables: Record<string, Values[]> };
}) {
  const def = formByCode(code)!;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<StrValues>(toStr(initial?.fields));
  const [tables, setTables] = useState<Record<string, StrValues[]>>(() =>
    Object.fromEntries(def.tables.map((t) => [t.key, initial?.tables[t.key]?.map((r) => toStr(r)) ?? Array.from({ length: t.minRows }, () => ({}))])),
  );
  const productById = new Map(options.products.map((p) => [p.id, p]));

  const data = { fields, tables };
  const gaps = formGaps(def, data);
  const flags = def.flags?.(data, { submittedAt: null, now: new Date() }) ?? [];
  const chain = def.chain(data);

  const req = (f: FieldDef, row?: StrValues) => (typeof f.required === "function" ? f.required({ fields, row }) : !!f.required);
  const setRow = (t: string, i: number, patch: StrValues) =>
    setTables((s) => ({ ...s, [t]: (s[t] ?? []).map((r, idx) => (idx === i ? { ...r, ...patch } : r)) }));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await saveFormAction(code, documentId ?? null, { fields, tables });
      if (!res.ok) return setError(res.error);
      router.push(`/forms/${code}/${res.id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <section className="card">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="section-title">{def.formNumber} · {def.title}</h2>
          <span className="text-xs text-mute">Field * wajib sebelum diajukan</span>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {def.fields.map((f) => (
            <div key={f.key} className={SPAN[f.span ?? 1]}>
              <label htmlFor={`fm-${f.key}`} className="field-label">
                {f.label}
                {req(f) && <span className="text-bad"> *</span>}
              </label>
              <FormInput
                field={f}
                id={`fm-${f.key}`}
                value={fields[f.key] ?? ""}
                onChange={(v) => setFields((s) => ({ ...s, [f.key]: v }))}
                options={options}
                required={req(f)}
              />
              {f.hint && <p className="mt-1 text-xs text-mute">{f.hint}</p>}
            </div>
          ))}
        </div>
      </section>

      {def.tables.map((t) => {
        const list = tables[t.key] ?? [];
        return (
          <section key={t.key} className="card">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="section-title">{t.label}</h2>
              <span className="text-xs text-mute">minimal {t.minRows} baris</span>
            </div>
            <div className="-mx-5 overflow-x-auto px-5">
              <table className="tbl tbl-compact" style={{ minWidth: Math.max(640, t.columns.length * 150) }}>
                <thead>
                  <tr>
                    <th className="w-8">#</th>
                    {t.columns.map((c) => (
                      <th key={c.key} className={c.type === "product" ? "min-w-[280px]" : "min-w-[120px]"} title={c.hint}>
                        {c.label}
                        {c.required === true && <span className="text-bad"> *</span>}
                      </th>
                    ))}
                    <th className="w-10"><span className="sr-only">Hapus</span></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((row, i) => (
                    <tr key={i} className="align-top">
                      <td className="pt-[14px] text-mute tabular-nums">{i + 1}</td>
                      {t.columns.map((c) => {
                        const product = c.productKey ? productById.get(row[c.productKey] ?? "") : undefined;
                        return (
                          <td key={c.key}>
                            <FormInput
                              field={{ ...c, label: `${c.label} baris ${i + 1}` }}
                              id={`fm-${t.key}-${i}-${c.key}`}
                              value={row[c.key] ?? ""}
                              onChange={(v) => {
                                const patch: StrValues = { [c.key]: v };
                                // Ganti produk: kosongkan kemasan yang tidak tersedia.
                                if (c.type === "product") {
                                  const p = productById.get(v);
                                  for (const pc of t.columns.filter((x) => x.productKey === c.key)) {
                                    const cur = row[pc.key] ?? "";
                                    patch[pc.key] = p && p.packagings.includes(cur as never) ? cur : pc.required === true ? (p?.packagings[0] ?? "") : "";
                                  }
                                }
                                setRow(t.key, i, patch);
                              }}
                              options={options}
                              packagings={c.type === "packaging" ? (product?.packagings ?? []) : undefined}
                              required={req(c, row)}
                              compact
                            />
                          </td>
                        );
                      })}
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost text-mute hover:text-bad"
                          aria-label={`Hapus ${t.label} baris ${i + 1}`}
                          disabled={list.length <= t.minRows}
                          onClick={() => setTables((s) => ({ ...s, [t.key]: list.filter((_, idx) => idx !== i) }))}
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              className="btn btn-sm mt-3"
              disabled={!!t.maxRows && list.length >= t.maxRows}
              onClick={() => setTables((s) => ({ ...s, [t.key]: [...list, {}] }))}
            >
              + Tambah baris
            </button>
          </section>
        );
      })}

      {flags.map((f, i) => (
        <div key={i} className={`callout ${f.tone === "bad" ? "callout-bad" : f.tone === "info" ? "callout-info" : "callout-warn"}`}>{f.text}</div>
      ))}
      {gaps.length > 0 && (
        <div className="callout callout-warn">
          <strong>Belum bisa diajukan:</strong> {gaps.join("; ")}. Draf tetap bisa disimpan.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="mr-auto text-[12.5px] text-mute">
          Jalur approval: {chain.length ? chain.map((r) => ROLE_LABELS[r]).join(" » ") : "—"}
          {def.sections.length > 0 && ` · bagian ${def.sections.map((s) => ROLE_LABELS[s.fillBy]).join(", ")} diisi saat gilirannya`}
        </span>
        {error && <p role="alert" className="w-full text-right text-[13px] text-bad">{error}</p>}
        <button type="button" className="btn" onClick={() => router.back()} disabled={pending}>Batal</button>
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Menyimpan…" : "Simpan draf"}</button>
      </div>
      {isEmpty(documentId) && <p className="text-xs text-mute">Setelah disimpan, tinjau lalu ajukan. Nomor formulir diberikan saat diajukan.</p>}
    </form>
  );
}
