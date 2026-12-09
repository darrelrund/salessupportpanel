"use client";

import { useState } from "react";
import type { OdooProduct, PackagingCode } from "@/lib/odoo";
import { PACKAGING_LABELS } from "@/modules/quotation/pricing";

type PickerProduct = Pick<OdooProduct, "id" | "code" | "name" | "family" | "variant" | "packagings">;

const norm = (s: string) => s.toLowerCase();

/**
 * Pemilih produk per baris: kotak cari (kode / nama / family) → product family → product variant.
 * Satu variant = satu produk Odoo. Bila pencarian hanya cocok satu produk, langsung terpilih.
 */
export function ProductPicker({
  products,
  productId,
  onChange,
  label,
  required = true,
}: {
  products: readonly PickerProduct[];
  productId: string;
  onChange: (productId: string) => void;
  /** Mis. "baris 1", untuk aria-label. */
  label: string;
  /** Validasi HTML; formulir online memakai false (draf boleh belum lengkap, kekurangan dicek terpisah). */
  required?: boolean;
}) {
  const current = products.find((p) => p.id === productId);
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState(current?.family ?? "");

  const needle = norm(query.trim());
  const matches = needle
    ? products.filter((p) => [p.code, p.name, p.family, p.variant].some((x) => norm(x).includes(needle)))
    : products;
  const families = [...new Set(matches.map((p) => p.family))].sort();
  const activeFamily = current?.family ?? family;
  const variants = matches.filter((p) => p.family === activeFamily);

  function search(value: string) {
    setQuery(value);
    const n = norm(value.trim());
    if (!n) return;
    const hits = products.filter((p) => [p.code, p.name, p.family, p.variant].some((x) => norm(x).includes(n)));
    if (hits.length === 1) {
      setFamily(hits[0]!.family);
      onChange(hits[0]!.id);
    }
  }

  function pickFamily(f: string) {
    setFamily(f);
    const inFamily = matches.filter((p) => p.family === f);
    if (inFamily.length === 1) onChange(inFamily[0]!.id);
    else if (current && current.family !== f) onChange("");
  }

  return (
    <div className="flex flex-col gap-1.5">
      <input
        type="search"
        aria-label={`Cari produk ${label}`}
        placeholder="Cari kode / nama produk"
        className="input input-sm"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className="grid grid-cols-2 gap-1.5">
        <select aria-label={`Product family ${label}`} className="input input-sm" value={activeFamily} onChange={(e) => pickFamily(e.target.value)}>
          <option value="">Family</option>
          {(activeFamily && !families.includes(activeFamily) ? [activeFamily, ...families] : families).map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
        <select
          aria-label={`Product variant ${label}`}
          className="input input-sm"
          value={productId}
          onChange={(e) => onChange(e.target.value)}
          disabled={!activeFamily}
          required={required}
        >
          <option value="">Variant</option>
          {(current && !variants.some((v) => v.id === current.id) ? [current, ...variants] : variants).map((p) => (
            <option key={p.id} value={p.id}>{p.variant}</option>
          ))}
        </select>
      </div>
      {current && <div className="font-mono text-[11.5px] text-mute">{current.code}</div>}
    </div>
  );
}

/** Pilihan kemasan untuk produk terpilih (hanya kemasan yang tersedia). */
export function PackagingSelect({
  packagings,
  value,
  onChange,
  label,
  required = true,
}: {
  packagings: readonly PackagingCode[] | undefined;
  value: PackagingCode | "";
  onChange: (v: PackagingCode) => void;
  label: string;
  required?: boolean;
}) {
  return (
    <select
      aria-label={`Kemasan ${label}`}
      className="input input-sm"
      value={value}
      onChange={(e) => onChange(e.target.value as PackagingCode)}
      disabled={!packagings?.length}
      required={required}
    >
      <option value="">Kemasan</option>
      {(packagings ?? []).map((k) => (
        <option key={k} value={k}>{PACKAGING_LABELS[k]}</option>
      ))}
    </select>
  );
}
