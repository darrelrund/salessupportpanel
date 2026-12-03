"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { saveQuotationAction } from "@/app/(app)/quotations/actions";
import { formatRupiah } from "@/lib/format";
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
import { alternativesFor, shippingCities } from "@/modules/shipping/calc";
import { DELIVERY_LABELS, DELIVERY_TERMS, type DeliveryTerms } from "@/modules/shipping/schema";
import { ApprovalStepper } from "./approval-stepper";

type Item = { productId: string; qty: string; unitPrice: string; discount: string };

type Props = {
  options: QuotationFormOptions;
  documentId?: string;
  initial?: QuotationInput;
  /** Customer yang langsung terpilih di Quotation baru (mis. dari halaman detail customer). */
  defaultCustomerId?: string;
  /** Quotation dibuat dari RFQ ini (ditautkan saat disimpan). */
  rfqId?: string;
};

const emptyItem = (): Item => ({ productId: "", qty: "1", unitPrice: "", discount: "0" });

const lineTotal = (i: Item) => {
  const net = Math.round((Number(i.unitPrice) || 0) * (1 - (Number(i.discount) || 0) / 100));
  return { net, subtotal: Math.round((Number(i.qty) || 0) * net) };
};

function Section({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="card">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="section-title">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function QuotationForm({ options, documentId, initial, defaultCustomerId, rfqId }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [customerId, setCustomerId] = useState(initial?.customerId ?? defaultCustomerId ?? "");
  const [items, setItems] = useState<Item[]>(
    initial?.items.map((i) => ({
      productId: i.productId,
      qty: String(i.qty),
      unitPrice: String(i.unitPrice),
      discount: String(i.discount ?? 0),
    })) ?? [emptyItem()],
  );
  const [top, setTop] = useState<TopOption>(initial?.top ?? "CBD");
  const [validityDays, setValidityDays] = useState(String(initial?.validityDays ?? 30));
  const [specialTypes, setSpecialTypes] = useState<SpecialType[]>(initial?.specialTypes ?? []);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const cities = useMemo(() => shippingCities(options.shippingRates), [options.shippingRates]);
  const initialCustomer = options.customers.find((c) => c.id === (initial?.customerId ?? defaultCustomerId));
  const [terms, setTerms] = useState<DeliveryTerms>(initial?.delivery?.terms ?? "FRANCO");
  const [city, setCity] = useState(
    initial?.delivery?.city ?? (initialCustomer && cities.includes(initialCustomer.city) ? initialCustomer.city : ""),
  );
  const [rateId, setRateId] = useState(initial?.delivery?.shippingRateId ?? "");

  const customer = options.customers.find((c) => c.id === customerId);
  const productById = useMemo(() => new Map(options.products.map((p) => [p.id, p])), [options.products]);

  // Pratinjau saja. Tanda TOP, alasan Quotation khusus, dan jalur approval dihitung ulang di server.
  const ruleInput = {
    validityDays: Number(validityDays) || 0,
    discounts: items.map((i) => Number(i.discount) || 0),
    specialTypes,
  };
  const reasons = specialReasons(ruleInput);
  const chain = quotationChain(ruleInput);
  const topException = !!customer && isTopException(top, customer.repeatOrderCount);
  const total = items.reduce((sum, i) => sum + lineTotal(i).subtotal, 0);
  const weightKg = items.reduce((sum, i) => sum + (Number(i.qty) || 0) * (productById.get(i.productId)?.weightKg ?? 0), 0);
  const cityRates = alternativesFor(options.shippingRates, city, weightKg);
  const selected = cityRates.find((r) => r.rate.id === rateId);

  function onCustomerChange(id: string) {
    setCustomerId(id);
    const count = options.customers.find((c) => c.id === id)?.repeatOrderCount ?? 0;
    setTop(count >= REPEAT_ORDER_THRESHOLD ? "NET30" : "CBD");
    const cust = options.customers.find((c) => c.id === id);
    if (cust && cities.includes(cust.city)) {
      setCity(cust.city);
      setRateId("");
    }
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
      delivery: { terms, city: terms === "FRANCO" ? city : "", shippingRateId: terms === "FRANCO" && rateId ? rateId : undefined },
    };
    startTransition(async () => {
      const res = await saveQuotationAction(documentId ?? null, payload, rfqId ?? null);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/quotations/${res.id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit}>
      <div className="flex min-w-0 flex-col gap-4">
        <Section title="Customer">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
            <div>
              <label htmlFor="f-customer" className="field-label">Customer (dari Odoo)</label>
              <select id="f-customer" className="input" value={customerId} onChange={(e) => onCustomerChange(e.target.value)} required>
                <option value="">Pilih customer</option>
                {options.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.city}
                  </option>
                ))}
              </select>
            </div>
            <div className="rounded-lg bg-soft px-3 py-2">
              <div className="text-[12.5px] text-mute">Repeat order</div>
              {customer ? (
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-bold tabular-nums">{customer.repeatOrderCount}</span>
                  <span className={`text-xs ${customer.repeatOrderCount < REPEAT_ORDER_THRESHOLD ? "text-warn" : "text-acc"}`}>
                    {customer.repeatOrderCount < REPEAT_ORDER_THRESHOLD ? "standar CBD" : "TOP kredit sesuai standar"}
                  </span>
                </div>
              ) : (
                <div className="text-sm text-mute">—</div>
              )}
            </div>
          </div>
        </Section>

        <Section
          title="Produk"
          aside={<span className="text-xs text-mute">Harga satuan otomatis dari list price Odoo, bisa diubah</span>}
        >
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="tbl tbl-compact min-w-[860px]">
              <thead>
                <tr>
                  <th className="min-w-[260px]">Produk</th>
                  <th className="w-24">Qty</th>
                  <th className="w-40">Harga satuan</th>
                  <th className="w-24">Diskon %</th>
                  <th className="num w-32">Harga net</th>
                  <th className="num w-36">Subtotal</th>
                  <th className="w-10"><span className="sr-only">Hapus</span></th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, i) => {
                  const product = productById.get(item.productId);
                  const { net, subtotal } = lineTotal(item);
                  return (
                    <tr key={i} className="align-top">
                      <td>
                        <select
                          aria-label={`Produk baris ${i + 1}`}
                          className="input input-sm"
                          value={item.productId}
                          onChange={(e) => onProductChange(i, e.target.value)}
                          required
                        >
                          <option value="">Pilih produk</option>
                          {options.products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.code} · {p.name}
                            </option>
                          ))}
                        </select>
                        {product && (
                          <div className="mt-1 text-xs text-mute">
                            {product.uom} · list {formatRupiah(product.listPrice)}
                          </div>
                        )}
                      </td>
                      <td>
                        <input aria-label={`Qty baris ${i + 1}`} type="number" min="0" step="any" className="input input-sm" value={item.qty} onChange={(e) => updateItem(i, { qty: e.target.value })} required />
                      </td>
                      <td>
                        <input aria-label={`Harga satuan baris ${i + 1}`} type="number" min="0" step="1" className="input input-sm" value={item.unitPrice} onChange={(e) => updateItem(i, { unitPrice: e.target.value })} required />
                      </td>
                      <td>
                        <input aria-label={`Diskon baris ${i + 1}`} type="number" min="0" max="100" step="any" className="input input-sm" value={item.discount} onChange={(e) => updateItem(i, { discount: e.target.value })} />
                      </td>
                      <td className="num pt-[18px]">{formatRupiah(net)}</td>
                      <td className="num pt-[18px] font-semibold">{formatRupiah(subtotal)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost text-mute hover:text-bad"
                          onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== i))}
                          disabled={items.length === 1}
                          aria-label={`Hapus baris ${i + 1}`}
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <button type="button" className="btn btn-sm" onClick={() => setItems((p) => [...p, emptyItem()])}>
              + Tambah baris
            </button>
            <span className="text-[15px] font-bold tabular-nums">Total {formatRupiah(total)}</span>
          </div>
        </Section>

        <Section title="Syarat penawaran">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="f-top" className="field-label">Term of payment</label>
              <select id="f-top" className="input" value={top} onChange={(e) => setTop(e.target.value as TopOption)} disabled={!customer}>
                {TOP_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {TOP_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="f-validity" className="field-label">Masa berlaku (hari)</label>
              <input
                id="f-validity"
                type="number"
                min="1"
                max="365"
                step="1"
                className="input"
                value={validityDays}
                onChange={(e) => setValidityDays(e.target.value)}
                required
              />
            </div>
            <fieldset className="sm:col-span-2">
              <legend className="field-label">Quotation khusus</legend>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {SPECIAL_TYPES.map((t) => (
                  <label key={t} className="flex min-h-8 items-center gap-2 text-[13.5px]">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[var(--acc)]"
                      checked={specialTypes.includes(t)}
                      onChange={(e) => toggleSpecial(t, e.target.checked)}
                    />
                    {t}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="sm:col-span-2">
              <label htmlFor="f-notes" className="field-label">Catatan untuk customer (opsional)</label>
              <textarea id="f-notes" className="input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
            </div>
          </div>
        </Section>

        <Section
          title="Pengiriman"
          aside={<span className="text-xs text-mute">Estimasi ongkir hanya acuan harga Franco, tidak ditambahkan ke total</span>}
        >
          <fieldset>
            <legend className="field-label">Syarat pengiriman</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {DELIVERY_TERMS.map((t) => (
                <label key={t} className="flex min-h-8 items-center gap-2 text-[13.5px]">
                  <input type="radio" name="terms" className="h-4 w-4 accent-[var(--acc)]" checked={terms === t} onChange={() => setTerms(t)} />
                  {DELIVERY_LABELS[t]}
                </label>
              ))}
            </div>
          </fieldset>
          {terms === "FRANCO" && (
            <div className="mt-4 grid gap-4 md:grid-cols-[220px_minmax(0,1fr)]">
              <div>
                <label htmlFor="f-city" className="field-label">Kota tujuan</label>
                <select
                  id="f-city"
                  className="input"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setRateId("");
                  }}
                >
                  <option value="">Pilih kota</option>
                  {cities.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-mute">Berat total {weightKg.toLocaleString("id-ID")} kg</p>
              </div>
              <div>
                <label htmlFor="f-rate" className="field-label">Tarif acuan (opsional)</label>
                <select id="f-rate" className="input" value={rateId} onChange={(e) => setRateId(e.target.value)} disabled={!city}>
                  <option value="">{city ? "Tanpa tarif acuan" : "Pilih kota dulu"}</option>
                  {cityRates.map(({ rate, estimate }, idx) => (
                    <option key={rate.id} value={rate.id}>
                      {rate.origin} · {rate.vehicle} · {rate.carrier} — {formatRupiah(estimate.total || rate.cost)}
                      {weightKg > 0 ? ` (${estimate.trips} trip)` : "/trip"}
                      {idx === 0 && cityRates.length > 1 ? " · termurah" : ""}
                    </option>
                  ))}
                </select>
                {selected && (
                  <div className="mt-2 grid grid-cols-3 gap-3 rounded-lg bg-soft px-3 py-2 text-[13px]">
                    <div>
                      <div className="text-mute">Trip</div>
                      <div className="font-semibold tabular-nums">{selected.estimate.trips} × {selected.rate.capacityKg.toLocaleString("id-ID")} kg</div>
                    </div>
                    <div>
                      <div className="text-mute">Estimasi ongkir</div>
                      <div className="font-semibold tabular-nums">{formatRupiah(selected.estimate.total)}</div>
                    </div>
                    <div>
                      <div className="text-mute">Per kg</div>
                      <div className="font-semibold tabular-nums">{formatRupiah(Math.round(selected.estimate.perKg))}</div>
                    </div>
                  </div>
                )}
                {city && cityRates.length === 0 && <p className="mt-1 text-xs text-mute">Belum ada tarif untuk kota ini.</p>}
              </div>
            </div>
          )}
        </Section>

        {topException && (
          <div className="callout callout-warn">
            <strong>TOP di luar standar.</strong> Customer ini baru punya {customer?.repeatOrderCount} repeat order. Quotation akan
            ditandai dan Leader Bisnis yang memutuskan.
          </div>
        )}

        <section className="card sticky bottom-3 z-[5] flex flex-wrap items-center gap-x-8 gap-y-4 shadow-[0_8px_24px_rgb(15_30_26/0.10)]">
          <div>
            <div className="text-[12.5px] text-mute">Total (sebelum PPN)</div>
            <div className="text-2xl font-bold tracking-tight tabular-nums">{formatRupiah(total)}</div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] text-mute">
              Jalur approval otomatis · {reasons.length > 0 ? `Quotation khusus: ${reasons.join(", ")}` : "Quotation rutin"}
            </div>
            <div className="mt-1.5">
              <ApprovalStepper status="DRAFT" chain={chain} currentStep={0} />
            </div>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto">
            {error && <p role="alert" className="max-w-sm text-[13px] text-bad">{error}</p>}
            <div className="flex gap-2">
              <button type="button" className="btn" onClick={() => router.back()} disabled={pending}>
                Batal
              </button>
              <button type="submit" className="btn btn-primary flex-1" disabled={pending}>
                {pending ? "Menyimpan…" : "Simpan draf"}
              </button>
            </div>
          </div>
        </section>
        <p className="text-xs text-mute">Setelah disimpan, tinjau lalu ajukan untuk approval. Nomor Quotation diberikan saat diajukan.</p>
      </div>
    </form>
  );
}
