"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { saveQuotationAction } from "@/app/(app)/quotations/actions";
import { formatRupiah } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/roles";
import type { QuotationFormOptions } from "@/modules/quotation/queries";
import { quotationChain, specialReasons, SPECIAL_TYPES, type SpecialType } from "@/modules/quotation/rules";
import type { QuotationInput } from "@/modules/quotation/schema";
import {
  isTopException,
  REPEAT_ORDER_THRESHOLD,
  TOP_LABELS,
  TOP_OPTIONS,
  type TopOption,
} from "@/modules/quotation/top";

type Item = { productId: string; qty: string; unitPrice: string; discount: string };

type Props = {
  options: QuotationFormOptions;
  documentId?: string;
  initial?: QuotationInput;
};

const lineTotal = (i: Item) => {
  const net = Math.round((Number(i.unitPrice) || 0) * (1 - (Number(i.discount) || 0) / 100));
  return { net, subtotal: Math.round((Number(i.qty) || 0) * net) };
};

export function QuotationForm({ options, documentId, initial }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [customerId, setCustomerId] = useState(initial?.customerId ?? "");
  const [items, setItems] = useState<Item[]>(
    initial?.items.map((i) => ({
      productId: i.productId,
      qty: String(i.qty),
      unitPrice: String(i.unitPrice),
      discount: String(i.discount ?? 0),
    })) ?? [{ productId: "", qty: "1", unitPrice: "", discount: "0" }],
  );
  const [top, setTop] = useState<TopOption>(initial?.top ?? "CBD");
  const [validityDays, setValidityDays] = useState(String(initial?.validityDays ?? 30));
  const [specialTypes, setSpecialTypes] = useState<SpecialType[]>(initial?.specialTypes ?? []);
  const [notes, setNotes] = useState(initial?.notes ?? "");

  const customer = options.customers.find((c) => c.id === customerId);
  const productById = useMemo(() => new Map(options.products.map((p) => [p.id, p])), [options.products]);

  // Pratinjau saja. Tanda TOP, alasan SPH khusus, dan jalur approval dihitung ulang di server.
  const ruleInput = {
    validityDays: Number(validityDays) || 0,
    discounts: items.map((i) => Number(i.discount) || 0),
    specialTypes,
  };
  const reasons = specialReasons(ruleInput);
  const chain = quotationChain(ruleInput);
  const topException = !!customer && isTopException(top, customer.repeatOrderCount);
  const total = items.reduce((sum, i) => sum + lineTotal(i).subtotal, 0);

  function onCustomerChange(id: string) {
    setCustomerId(id);
    const count = options.customers.find((c) => c.id === id)?.repeatOrderCount ?? 0;
    setTop(count >= REPEAT_ORDER_THRESHOLD ? "NET30" : "CBD");
  }

  function updateItem(index: number, patch: Partial<Item>) {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  }

  function onProductChange(index: number, productId: string) {
    const product = productById.get(productId);
    updateItem(index, { productId, unitPrice: product ? String(product.listPrice) : "" });
  }

  function toggleSpecial(t: SpecialType, on: boolean) {
    setSpecialTypes((prev) => (on ? [...prev.filter((x) => x !== t), t] : prev.filter((x) => x !== t)));
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = {
      customerId,
      items: items.map((i) => ({
        productId: i.productId,
        qty: Number(i.qty),
        unitPrice: Number(i.unitPrice),
        discount: Number(i.discount) || 0,
      })),
      top,
      validityDays: Number(validityDays),
      specialTypes,
      notes,
    };
    startTransition(async () => {
      const res = await saveQuotationAction(documentId ?? null, payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/quotations/${res.id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="card grid gap-4 md:grid-cols-3">
        <label className="block md:col-span-2">
          <span className="text-sm font-medium">Customer (Odoo)</span>
          <select className="input mt-1" value={customerId} onChange={(e) => onCustomerChange(e.target.value)} required>
            <option value="">— Pilih customer —</option>
            {options.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.city}
              </option>
            ))}
          </select>
          {customer && (
            <span className="mt-1 block text-xs text-slate-500">
              Repeat order: {customer.repeatOrderCount}
              {customer.repeatOrderCount < REPEAT_ORDER_THRESHOLD
                ? ` (standar CBD; TOP kredit setelah ${REPEAT_ORDER_THRESHOLD} order)`
                : " (TOP kredit sesuai standar)"}
            </span>
          )}
        </label>

        <label className="block">
          <span className="text-sm font-medium">Term of Payment</span>
          <select className="input mt-1" value={top} onChange={(e) => setTop(e.target.value as TopOption)} disabled={!customer}>
            {TOP_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {TOP_LABELS[t]}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-medium">Masa berlaku (hari)</span>
          <input
            type="number"
            min="1"
            max="365"
            step="1"
            className="input mt-1"
            value={validityDays}
            onChange={(e) => setValidityDays(e.target.value)}
            required
          />
        </label>

        <fieldset className="md:col-span-2">
          <legend className="text-sm font-medium">Penawaran khusus</legend>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
            {SPECIAL_TYPES.map((t) => (
              <label key={t} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-emerald-700"
                  checked={specialTypes.includes(t)}
                  onChange={(e) => toggleSpecial(t, e.target.checked)}
                />
                {t}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {topException && (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          TOP di luar standar: customer ini baru punya {customer?.repeatOrderCount} repeat order. SPH akan ditandai dan
          Leader Bisnis yang memutuskan saat approval.
        </p>
      )}

      <div className="card">
        <h2 className="mb-3 font-medium">Item</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="pb-2">Produk</th>
                <th className="w-24 pb-2">Qty</th>
                <th className="w-40 pb-2">Harga satuan (Rp)</th>
                <th className="w-24 pb-2">Diskon %</th>
                <th className="w-36 pb-2 text-right">Harga net</th>
                <th className="w-40 pb-2 text-right">Subtotal</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {items.map((item, i) => {
                const product = productById.get(item.productId);
                const { net, subtotal } = lineTotal(item);
                return (
                  <tr key={i} className="align-top">
                    <td className="py-1 pr-2">
                      <select className="input" value={item.productId} onChange={(e) => onProductChange(i, e.target.value)} required>
                        <option value="">— Pilih produk —</option>
                        {options.products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} · {p.name}
                          </option>
                        ))}
                      </select>
                      {product && (
                        <span className="text-xs text-slate-500">
                          Satuan: {product.uom} · List price {formatRupiah(product.listPrice)}
                        </span>
                      )}
                    </td>
                    <td className="py-1 pr-2">
                      <input type="number" min="0" step="any" className="input" value={item.qty} onChange={(e) => updateItem(i, { qty: e.target.value })} required />
                    </td>
                    <td className="py-1 pr-2">
                      <input type="number" min="0" step="1" className="input" value={item.unitPrice} onChange={(e) => updateItem(i, { unitPrice: e.target.value })} required />
                    </td>
                    <td className="py-1 pr-2">
                      <input type="number" min="0" max="100" step="any" className="input" value={item.discount} onChange={(e) => updateItem(i, { discount: e.target.value })} />
                    </td>
                    <td className="py-3 text-right">{formatRupiah(net)}</td>
                    <td className="py-3 text-right">{formatRupiah(subtotal)}</td>
                    <td className="py-1 text-right">
                      <button
                        type="button"
                        className="px-2 py-2 text-slate-400 hover:text-red-600 disabled:opacity-30"
                        onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== i))}
                        disabled={items.length === 1}
                        aria-label="Hapus item"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 font-medium">
                <td colSpan={5} className="pt-3">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setItems((p) => [...p, { productId: "", qty: "1", unitPrice: "", discount: "0" }])}
                  >
                    + Tambah item
                  </button>
                </td>
                <td className="pt-3 text-right">{formatRupiah(total)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <label className="card block">
        <span className="text-sm font-medium">Catatan untuk customer (opsional)</span>
        <textarea className="input mt-1" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
      </label>

      <div className="card">
        <p className="text-sm text-slate-500">
          Jalur approval otomatis dari aturan SOP{" "}
          {reasons.length > 0 ? `(SPH khusus: ${reasons.join(", ")})` : "(SPH rutin)"}
        </p>
        <p className="mt-1 font-medium">
          {["SSS (Anda)", ...chain.map((r) => ROLE_LABELS[r])].join(" → ")}
        </p>
      </div>

      {error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? "Menyimpan…" : "Simpan draft"}
        </button>
        <button type="button" className="btn-secondary" onClick={() => router.back()} disabled={pending}>
          Batal
        </button>
      </div>
      <p className="text-xs text-slate-500">Setelah disimpan, Anda bisa meninjau lalu mengajukan SPH untuk approval.</p>
    </form>
  );
}
