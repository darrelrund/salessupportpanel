"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { createRfqAction } from "@/app/(app)/rfq/actions";
import { formatRupiah } from "@/lib/format";
import type { QuotationFormOptions } from "@/modules/quotation/queries";
import { SPECIAL_TYPES, type SpecialType } from "@/modules/quotation/rules";
import { isTopException, TOP_LABELS, TOP_OPTIONS, type TopOption } from "@/modules/quotation/top";
import { discountForTarget } from "@/modules/rfq/rules";
import { shippingCities } from "@/modules/shipping/calc";
import { DELIVERY_LABELS, DELIVERY_TERMS, type DeliveryTerms } from "@/modules/shipping/schema";

type Item = { productId: string; qty: string; targetPrice: string };
const emptyItem = (): Item => ({ productId: "", qty: "1", targetPrice: "" });

/** Form RFQ untuk Sales: data yang dibutuhkan SSS untuk membuat Quotation. */
export function RfqForm({ options, defaultCustomerId }: { options: QuotationFormOptions; defaultCustomerId?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const cities = useMemo(() => shippingCities(options.shippingRates), [options.shippingRates]);
  const productById = useMemo(() => new Map(options.products.map((p) => [p.id, p])), [options.products]);

  const initialCustomer = options.customers.find((c) => c.id === defaultCustomerId);
  const [customerId, setCustomerId] = useState(initialCustomer?.id ?? "");
  const [items, setItems] = useState<Item[]>([emptyItem()]);
  const [top, setTop] = useState<TopOption>("CBD");
  const [terms, setTerms] = useState<DeliveryTerms>("FRANCO");
  const [city, setCity] = useState(initialCustomer?.city ?? "");
  const [specialTypes, setSpecialTypes] = useState<SpecialType[]>([]);
  const [neededBy, setNeededBy] = useState("");
  const [notes, setNotes] = useState("");

  const customer = options.customers.find((c) => c.id === customerId);
  const topException = !!customer && isTopException(top, customer.repeatOrderCount);

  function updateItem(i: number, patch: Partial<Item>) {
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = {
      customerId,
      items: items.map((i) => ({
        productId: i.productId,
        qty: Number(i.qty),
        targetPrice: i.targetPrice ? Number(i.targetPrice) : undefined,
      })),
      top,
      delivery: { terms, city: terms === "FRANCO" ? city : "" },
      specialTypes,
      neededBy,
      notes,
    };
    startTransition(async () => {
      const res = await createRfqAction(payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/rfq/${res.id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <section className="card grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <label htmlFor="r-customer" className="field-label">Customer (dari Odoo)</label>
          <select
            id="r-customer"
            className="input"
            value={customerId}
            onChange={(e) => {
              setCustomerId(e.target.value);
              const c = options.customers.find((x) => x.id === e.target.value);
              if (c) setCity(c.city);
            }}
            required
          >
            <option value="">Pilih customer</option>
            {options.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.city} · {c.repeatOrderCount} repeat order
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-mute">Customer baru belum ada di Odoo? Minta SSS membuat Pendaftaran Customer dulu.</p>
        </div>
      </section>

      <section className="card">
        <h2 className="section-title mb-4">Produk yang diminta</h2>
        <div className="-mx-5 overflow-x-auto px-5">
          <table className="tbl tbl-compact min-w-[720px]">
            <thead>
              <tr>
                <th className="min-w-[260px]">Produk</th>
                <th className="w-28">Qty</th>
                <th className="w-44">Harga target / unit (opsional)</th>
                <th className="num w-28">Setara diskon</th>
                <th className="w-10"><span className="sr-only">Hapus</span></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, i) => {
                const p = productById.get(item.productId);
                const disc = p ? discountForTarget(p.listPrice, Number(item.targetPrice) || undefined) : 0;
                return (
                  <tr key={i} className="align-top">
                    <td>
                      <select aria-label={`Produk baris ${i + 1}`} className="input input-sm" value={item.productId} onChange={(e) => updateItem(i, { productId: e.target.value })} required>
                        <option value="">Pilih produk</option>
                        {options.products.map((op) => (
                          <option key={op.id} value={op.id}>{op.code} · {op.name}</option>
                        ))}
                      </select>
                      {p && <div className="mt-1 text-xs text-mute">{p.uom} · list {formatRupiah(p.listPrice)}</div>}
                    </td>
                    <td>
                      <input aria-label={`Qty baris ${i + 1}`} type="number" min="0" step="any" className="input input-sm" value={item.qty} onChange={(e) => updateItem(i, { qty: e.target.value })} required />
                    </td>
                    <td>
                      <input aria-label={`Harga target baris ${i + 1}`} type="number" min="0" step="1" className="input input-sm" value={item.targetPrice} onChange={(e) => updateItem(i, { targetPrice: e.target.value })} placeholder="list price" />
                    </td>
                    <td className={`num pt-[14px] ${disc > 35 ? "font-semibold text-special" : ""}`}>{disc > 0 ? `${disc}%` : "—"}</td>
                    <td>
                      <button type="button" className="btn btn-sm btn-ghost text-mute hover:text-bad" onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== i))} disabled={items.length === 1} aria-label={`Hapus baris ${i + 1}`}>
                        ✕
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <button type="button" className="btn btn-sm mt-3" onClick={() => setItems((p) => [...p, emptyItem()])}>+ Tambah produk</button>
        <p className="mt-2 text-xs text-mute">Diskon &gt; 35% menjadikan Quotation khusus (approval sampai CCO, &gt; 50% sampai CEO).</p>
      </section>

      <section className="card grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="r-top" className="field-label">TOP yang diminta</label>
          <select id="r-top" className="input" value={top} onChange={(e) => setTop(e.target.value as TopOption)}>
            {TOP_OPTIONS.map((t) => (
              <option key={t} value={t}>{TOP_LABELS[t]}</option>
            ))}
          </select>
          {topException && <p className="mt-1 text-xs text-warn">Di luar standar: customer baru {customer?.repeatOrderCount} repeat order (standar CBD).</p>}
        </div>
        <div>
          <label htmlFor="r-needed" className="field-label">Dibutuhkan customer paling lambat (opsional)</label>
          <input id="r-needed" type="date" className="input" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} />
        </div>
        <fieldset>
          <legend className="field-label">Pengiriman</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {DELIVERY_TERMS.map((t) => (
              <label key={t} className="flex min-h-8 items-center gap-2 text-[13.5px]">
                <input type="radio" name="r-terms" className="h-4 w-4 accent-[var(--acc)]" checked={terms === t} onChange={() => setTerms(t)} />
                {DELIVERY_LABELS[t]}
              </label>
            ))}
          </div>
        </fieldset>
        {terms === "FRANCO" && (
          <div>
            <label htmlFor="r-city" className="field-label">Kota tujuan</label>
            <input id="r-city" className="input" list="r-cities" value={city} onChange={(e) => setCity(e.target.value)} />
            <datalist id="r-cities">
              {cities.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
        )}
        <fieldset className="sm:col-span-2">
          <legend className="field-label">Penawaran khusus (opsional)</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {SPECIAL_TYPES.map((t) => (
              <label key={t} className="flex min-h-8 items-center gap-2 text-[13.5px]">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[var(--acc)]"
                  checked={specialTypes.includes(t)}
                  onChange={(e) => setSpecialTypes((prev) => (e.target.checked ? [...prev, t] : prev.filter((x) => x !== t)))}
                />
                {t}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="sm:col-span-2">
          <label htmlFor="r-notes" className="field-label">Catatan untuk SSS (kemasan, PIC customer, dsb.)</label>
          <textarea id="r-notes" className="input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {error && <p role="alert" className="mr-auto text-[13px] text-bad">{error}</p>}
        <button type="button" className="btn" onClick={() => router.back()} disabled={pending}>Batal</button>
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Mengirim…" : "Kirim RFQ ke Sales Support"}</button>
      </div>
    </form>
  );
}
