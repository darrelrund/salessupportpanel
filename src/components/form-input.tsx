"use client";

import type { FieldDef } from "@/lib/forms";
import type { PackagingCode } from "@/lib/odoo";
import type { FormOptions } from "@/modules/forms/queries";
import { PACKAGING_LABELS } from "@/modules/quotation/pricing";
import { PackagingSelect, ProductPicker } from "./product-picker";

/**
 * Satu input formulir sesuai tipe field (mesin formulir). Nilai selalu string di state; server yang mengonversi.
 * `compact` = di dalam tabel (tanpa label terlihat).
 */
export function FormInput({
  field,
  id,
  value,
  onChange,
  options,
  packagings,
  required,
  compact = false,
}: {
  field: FieldDef;
  id: string;
  value: string;
  onChange: (v: string) => void;
  options?: FormOptions;
  /** Untuk `packaging`: kemasan yang tersedia untuk produk di baris ini. */
  packagings?: readonly PackagingCode[];
  required?: boolean;
  compact?: boolean;
}) {
  const cls = `input ${compact ? "input-sm" : ""}`;
  const aria = compact ? { "aria-label": field.label } : {};
  switch (field.type) {
    case "textarea":
      return <textarea id={id} className={cls} rows={compact ? 1 : 3} value={value} onChange={(e) => onChange(e.target.value)} maxLength={2000} {...aria} />;
    case "number":
    case "money":
      return (
        <input id={id} type="number" min="0" step={field.type === "money" ? "1000" : "any"} className={cls} value={value} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} {...aria} />
      );
    case "date":
      return <input id={id} type="date" className={cls} value={value} onChange={(e) => onChange(e.target.value)} {...aria} />;
    case "month":
      return <input id={id} type="month" className={cls} value={value} onChange={(e) => onChange(e.target.value)} {...aria} />;
    case "select":
      return (
        <select id={id} className={cls} value={value} onChange={(e) => onChange(e.target.value)} {...aria}>
          <option value="">Pilih</option>
          {(field.options ?? []).map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      );
    case "customer":
      return (
        <select id={id} className={cls} value={value} onChange={(e) => onChange(e.target.value)} {...aria}>
          <option value="">{required ? "Pilih customer" : "— (tanpa customer Odoo)"}</option>
          {(options?.customers ?? []).map((c) => (
            <option key={c.id} value={c.id}>{c.name} · {c.city}</option>
          ))}
        </select>
      );
    case "product":
      return <ProductPicker products={options?.products ?? []} productId={value} onChange={onChange} label={field.label} required={false} />;
    case "packaging":
      return packagings ? (
        <PackagingSelect packagings={packagings} value={(value as PackagingCode) || ""} onChange={onChange} label={field.label} required={false} />
      ) : (
        <select id={id} className={cls} value={value} onChange={(e) => onChange(e.target.value)} {...aria}>
          <option value="">Kemasan</option>
          {Object.entries(PACKAGING_LABELS).map(([k, l]) => (
            <option key={k} value={k}>{l}</option>
          ))}
        </select>
      );
    default:
      return <input id={id} className={cls} value={value} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} {...aria} />;
  }
}
