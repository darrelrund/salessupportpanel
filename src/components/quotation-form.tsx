"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { saveQuotationAction } from "@/app/(app)/quotations/actions";
import { formatRupiah } from "@/lib/format";
import type { QuotationFormOptions } from "@/modules/quotation/queries";
import type { QuotationInput } from "@/modules/quotation/schema";
import {
  allowedTopOptions,
  REPEAT_ORDER_THRESHOLD,
  TOP_LABELS,
  type TopOption,
} from "@/modules/quotation/top";

type Item = { productId: string; qty: string; unitPrice: string };

type Props = {
  options: QuotationFormOptions;
  documentId?: string;
  initial?: QuotationInput;
  defaultValidUntil: string;
};

export function QuotationForm({ options, documentId, initial, defaultValidUntil }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [customerId, setCustomerId] = useState(initial?.customerId ?? "");
  const [items, setItems] = useState<Item[]>(
    initial?.items.map((i) => ({ productId: i.productId, qty: String(i.qty), unitPrice: String(i.unitPrice) })) ?? [
      { productId: "", qty: "1", unitPrice: "" },
    ],
  );
  const [top, setTop] = useState<TopOption>(initial?.top ?? "CBD");
  const [validUntil, setValidUntil] = useState(initial?.validUntil ?? defaultValidUntil);
  const [notes, setNotes] = useState(initial?.notes ?? "");

  const customer = options.customers.find((c) => c.id === customerId);
  // Pembatasan di UI hanya untuk kenyamanan. Aturan TOP tetap divalidasi ulang di server.
  const allowedTops = allowedTopOptions(customer?.repeatOrderCount ?? 0);
  const productById = useMemo(() => new Map(options.products.map((p) => [p.id, p])), [options.products]);

  const total = items.reduce((sum, i) => sum + Math.round((Number(i.qty) || 0) * (Number(i.unitPrice) || 0)), 0);

  function onCustomerChange(id: string) {
    setCustomerId(id);
    const count = options.customers.find((c) => c.id === id)?.repeatOrderCount ?? 0;
    if (!allowedTopOptions(count).includes(top)) setTop("CBD");
  }

  function updateItem(index: number, patch: Partial<Item>) {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  }

  function onProductChange(index: number, productId: string) {
    const product = productById.get(productId);
    updateItem(index, { productId, unitPrice: product ? String(product.listPrice) : "" });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = {
      customerId,
      items: items.map((i) => ({ productId: i.productId, qty: Number(i.qty), unitPrice: Number(i.unitPrice) })),
      top,
      validUntil,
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
      <div className="card grid gap-4 md:grid-cols-2">
        <label className="block">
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
                ? ` (wajib CBD, TOP kredit setelah ${REPEAT_ORDER_THRESHOLD} order)`
                : " (TOP kredit diizinkan)"}
            </span>
          )}
        </label>

        <label className="block">
          <span className="text-sm font-medium">Term of Payment</span>
          <select
            className="input mt-1"
            value={top}
            onChange={(e) => setTop(e.target.value as TopOption)}
            disabled={!customer}
          >
            {allowedTops.map((t) => (
              <option key={t} value={t}>
                {TOP_LABELS[t]}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-medium">Berlaku sampai</span>
          <input type="date" className="input mt-1" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} required />
        </label>
      </div>

      <div className="card">
        <h2 className="mb-3 font-medium">Item</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="pb-2">Produk</th>
                <th className="w-28 pb-2">Qty</th>
                <th className="w-44 pb-2">Harga satuan (Rp)</th>
                <th className="w-40 pb-2 text-right">Subtotal</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {items.map((item, i) => {
                const product = productById.get(item.productId);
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
                      {product && <span className="text-xs text-slate-500">Satuan: {product.uom} · List price {formatRupiah(product.listPrice)}</span>}
                    </td>
                    <td className="py-1 pr-2">
                      <input type="number" min="0" step="any" className="input" value={item.qty} onChange={(e) => updateItem(i, { qty: e.target.value })} required />
                    </td>
                    <td className="py-1 pr-2">
                      <input type="number" min="0" step="1" className="input" value={item.unitPrice} onChange={(e) => updateItem(i, { unitPrice: e.target.value })} required />
                    </td>
                    <td className="py-3 text-right">
                      {formatRupiah(Math.round((Number(item.qty) || 0) * (Number(item.unitPrice) || 0)))}
                    </td>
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
                <td colSpan={3} className="pt-3">
                  <button type="button" className="btn-secondary" onClick={() => setItems((p) => [...p, { productId: "", qty: "1", unitPrice: "" }])}>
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
