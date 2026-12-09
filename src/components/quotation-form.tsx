"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { saveQuotationAction } from "@/app/(app)/quotations/actions";
import { formatRupiah } from "@/lib/format";
import type { PackagingCode } from "@/lib/odoo";
import { creditUsage, CREDIT_WARN_PCT } from "@/modules/credit-limit/rules";
import { finalPrice, initialPrice, lineSubtotal, lineWeightKg } from "@/modules/quotation/pricing";
import type { QuotationFormOptions } from "@/modules/quotation/queries";
import { quotationChain, quotationGaps, specialReasons, SPECIAL_TYPES, type SpecialType } from "@/modules/quotation/rules";
import type { QuotationInput } from "@/modules/quotation/schema";
import { isTopException, REPEAT_ORDER_THRESHOLD, TOP_LABELS, TOP_OPTIONS, type TopOption } from "@/modules/quotation/top";
import { alternativesFor, shippingCities } from "@/modules/shipping/calc";
import { DELIVERY_LABELS, DELIVERY_TERMS, type DeliveryTerms } from "@/modules/shipping/schema";
import { ApprovalStepper } from "./approval-stepper";
import { PackagingSelect, ProductPicker } from "./product-picker";
import { Field } from "./form-field";

type Item = { productId: string; packaging: PackagingCode | ""; qty: string; discount: string };

type Recipient = {
  recipientCompany: string;
  recipientPic: string;
  recipientPhone: string;
  address: string;
  city: string;
  province: string;
  postalCode: string;
  handoverPoint: string;
  notes: string;
};

type Props = {
  options: QuotationFormOptions;
  documentId?: string;
  initial?: QuotationInput;
  /** Customer yang langsung terpilih di Quotation baru (mis. dari halaman detail customer). */
  defaultCustomerId?: string;
  /** Quotation dibuat dari RFQ ini (ditautkan saat disimpan). */
  rfqId?: string;
};

const emptyItem = (): Item => ({ productId: "", packaging: "", qty: "1", discount: "0" });
const emptyRecipient: Recipient = {
  recipientCompany: "",
  recipientPic: "",
  recipientPhone: "",
  address: "",
  city: "",
  province: "",
  postalCode: "",
  handoverPoint: "",
  notes: "",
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

  const customerFor = (id: string | undefined) => options.customers.find((c) => c.id === id);
  const initialCustomer = customerFor(initial?.customerId ?? defaultCustomerId);

  const [customerId, setCustomerId] = useState(initialCustomer?.id ?? "");
  const [items, setItems] = useState<Item[]>(
    initial?.items.map((i) => ({ productId: i.productId, packaging: i.packaging, qty: String(i.qty), discount: String(i.discount ?? 0) })) ?? [emptyItem()],
  );
  const [top, setTop] = useState<TopOption>(initial?.top ?? "CBD");
  const [validityDays, setValidityDays] = useState(String(initial?.validityDays ?? 30));
  const [deliveryTime, setDeliveryTime] = useState(initial?.deliveryTime ?? "");
  const [specialTypes, setSpecialTypes] = useState<SpecialType[]>(initial?.specialTypes ?? []);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [additionalTerms, setAdditionalTerms] = useState(initial?.additionalTerms ?? "");
  const [picEmail, setPicEmail] = useState(initial?.pic?.email ?? "");
  const [picCc, setPicCc] = useState((initial?.pic?.cc ?? []).join(", "));

  const cities = useMemo(() => shippingCities(options.shippingRates), [options.shippingRates]);
  const [terms, setTerms] = useState<DeliveryTerms>(initial?.delivery?.terms ?? "FRANCO");
  const [recipient, setRecipient] = useState<Recipient>(() => {
    const d = initial?.delivery;
    if (d) return { ...emptyRecipient, ...Object.fromEntries(Object.entries(d).filter(([, v]) => typeof v === "string")) };
    return initialCustomer
      ? { ...emptyRecipient, recipientCompany: initialCustomer.name, address: initialCustomer.address, city: initialCustomer.city }
      : emptyRecipient;
  });
  const [rateId, setRateId] = useState(initial?.delivery?.shippingRateId ?? "");
  const setR = (patch: Partial<Recipient>) => setRecipient((prev) => ({ ...prev, ...patch }));

  const customer = customerFor(customerId);
  const productById = useMemo(() => new Map(options.products.map((p) => [p.id, p])), [options.products]);

  // Pratinjau saja. Harga, tanda TOP, alasan Quotation khusus, jalur approval, dan credit dihitung ulang di server.
  const lines = items.map((i) => {
    const product = productById.get(i.productId);
    const initialP = product && i.packaging ? initialPrice(product.pricePerLiter, i.packaging) : 0;
    const finalP = finalPrice(initialP, Number(i.discount) || 0);
    const qty = Number(i.qty) || 0;
    return {
      product,
      initial: initialP,
      final: finalP,
      subtotal: lineSubtotal(finalP, qty),
      weightKg: product && i.packaging ? lineWeightKg(i.packaging, product.densityKgPerL, qty) : 0,
    };
  });
  const ruleInput = { validityDays: Number(validityDays) || 0, discounts: items.map((i) => Number(i.discount) || 0), specialTypes };
  const reasons = specialReasons(ruleInput);
  const chain = quotationChain(ruleInput);
  const topException = !!customer && isTopException(top, customer.repeatOrderCount);
  const total = lines.reduce((sum, l) => sum + l.subtotal, 0);
  const weightKg = lines.reduce((sum, l) => sum + l.weightKg, 0);
  const cityKey = cities.find((c) => c.toLowerCase() === recipient.city.trim().toLowerCase()) ?? "";
  const cityRates = alternativesFor(options.shippingRates, cityKey, weightKg);
  const selected = cityRates.find((r) => r.rate.id === rateId);
  const credit = customer ? creditUsage({ limit: customer.creditLimit, outstanding: customer.outstanding, amount: total, top }) : null;
  const gaps = quotationGaps({ items: items.filter((i) => i.productId), delivery: { terms, ...recipient } });

  function onCustomerChange(id: string) {
    setCustomerId(id);
    const cust = customerFor(id);
    setTop((cust?.repeatOrderCount ?? 0) >= REPEAT_ORDER_THRESHOLD ? "NET30" : "CBD");
    // Isi awal recipient dari data customer bila masih kosong / milik customer sebelumnya.
    if (cust) {
      setRecipient((prev) => ({
        ...prev,
        recipientCompany: !prev.recipientCompany || prev.recipientCompany === customer?.name ? cust.name : prev.recipientCompany,
        address: !prev.address || prev.address === customer?.address ? cust.address : prev.address,
        city: !prev.city || prev.city === customer?.city ? cust.city : prev.city,
      }));
      setRateId("");
    }
  }

  function updateItem(index: number, patch: Partial<Item>) {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  }

  function onProductChange(index: number, productId: string) {
    const product = productById.get(productId);
    const keep = items[index]?.packaging;
    const packaging = product ? (keep && product.packagings.includes(keep) ? keep : (product.packagings[0] ?? "")) : "";
    updateItem(index, { productId, packaging });
  }

  function toggleSpecial(t: SpecialType, on: boolean) {
    setSpecialTypes((prev) => (on ? [...prev.filter((x) => x !== t), t] : prev.filter((x) => x !== t)));
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = {
      customerId,
      items: items.map((i) => ({ productId: i.productId, packaging: i.packaging, qty: Number(i.qty), discount: Number(i.discount) || 0 })),
      top,
      validityDays: Number(validityDays),
      specialTypes,
      notes,
      pic: { email: picEmail.trim(), cc: picCc },
      delivery: { terms, ...recipient, shippingRateId: terms === "FRANCO" && rateId ? rateId : undefined },
      deliveryTime,
      additionalTerms,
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
        <Section title="Customer & PIC">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="md:col-span-2 grid gap-4 md:grid-cols-[minmax(0,1fr)_180px_220px]">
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
                      {customer.repeatOrderCount < REPEAT_ORDER_THRESHOLD ? "standar CBD" : "TOP kredit standar"}
                    </span>
                  </div>
                ) : (
                  <div className="text-sm text-mute">—</div>
                )}
              </div>
              <div className="rounded-lg bg-soft px-3 py-2">
                <div className="text-[12.5px] text-mute">Credit limit · piutang</div>
                {customer ? (
                  <div className="text-[13.5px] font-semibold tabular-nums">
                    {customer.creditLimit > 0 ? formatRupiah(customer.creditLimit) : "Belum ada limit"}
                    <span className="block text-xs font-normal text-mute">piutang {formatRupiah(customer.outstanding)}</span>
                  </div>
                ) : (
                  <div className="text-sm text-mute">—</div>
                )}
              </div>
            </div>
            <Field id="f-pic-email" label="Email PIC customer" type="email" value={picEmail} onChange={setPicEmail} placeholder="pic@customer.co.id" />
            <Field id="f-pic-cc" label="Cc (pisahkan dengan koma)" value={picCc} onChange={setPicCc} placeholder="purchasing@customer.co.id" />
          </div>
        </Section>

        <Section title="Produk" aside={<span className="text-xs text-mute">Harga PL per liter dari database produk · initial price = PL × isi kemasan</span>}>
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="tbl tbl-compact min-w-[1040px]">
              <thead>
                <tr>
                  <th className="min-w-[300px]">Produk</th>
                  <th className="w-36">Kemasan</th>
                  <th className="w-20">Qty</th>
                  <th className="num w-32">Initial price</th>
                  <th className="w-24">Diskon %</th>
                  <th className="num w-32">Final price</th>
                  <th className="num w-36">Subtotal</th>
                  <th className="w-10"><span className="sr-only">Hapus</span></th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, i) => {
                  const l = lines[i]!;
                  const label = `baris ${i + 1}`;
                  return (
                    <tr key={i} className="align-top">
                      <td>
                        <ProductPicker products={options.products} productId={item.productId} onChange={(id) => onProductChange(i, id)} label={label} />
                      </td>
                      <td>
                        <PackagingSelect packagings={l.product?.packagings} value={item.packaging} onChange={(packaging) => updateItem(i, { packaging })} label={label} />
                        {l.product && <div className="mt-1 text-xs text-mute">PL {formatRupiah(l.product.pricePerLiter)}/L</div>}
                      </td>
                      <td>
                        <input aria-label={`Qty ${label}`} type="number" min="1" step="1" className="input input-sm" value={item.qty} onChange={(e) => updateItem(i, { qty: e.target.value })} required />
                      </td>
                      <td className="num pt-[18px]">{l.initial ? formatRupiah(l.initial) : "—"}</td>
                      <td>
                        <input aria-label={`Diskon ${label}`} type="number" min="0" max="100" step="any" className="input input-sm" value={item.discount} onChange={(e) => updateItem(i, { discount: e.target.value })} />
                      </td>
                      <td className="num pt-[18px]">{l.initial ? formatRupiah(l.final) : "—"}</td>
                      <td className="num pt-[18px] font-semibold">{formatRupiah(l.subtotal)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost text-mute hover:text-bad"
                          onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== i))}
                          disabled={items.length === 1}
                          aria-label={`Hapus ${label}`}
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
          <div className="grid gap-4 sm:grid-cols-3">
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
              <label htmlFor="f-validity" className="field-label">Validity (hari)</label>
              <input id="f-validity" type="number" min="1" max="365" step="1" className="input" value={validityDays} onChange={(e) => setValidityDays(e.target.value)} required />
            </div>
            <Field id="f-delivery-time" label="Delivery time" value={deliveryTime} onChange={setDeliveryTime} placeholder="mis. 7 hari kerja setelah PO" />
            <fieldset className="sm:col-span-3">
              <legend className="field-label">Quotation khusus</legend>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {SPECIAL_TYPES.map((t) => (
                  <label key={t} className="flex min-h-8 items-center gap-2 text-[13.5px]">
                    <input type="checkbox" className="h-4 w-4 accent-[var(--acc)]" checked={specialTypes.includes(t)} onChange={(e) => toggleSpecial(t, e.target.checked)} />
                    {t}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="sm:col-span-3 grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="f-notes" className="field-label">Catatan untuk customer (opsional)</label>
                <textarea id="f-notes" className="input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
              </div>
              <div>
                <label htmlFor="f-terms" className="field-label">Additional term (Quotation Letter, opsional)</label>
                <textarea id="f-terms" className="input" rows={3} value={additionalTerms} onChange={(e) => setAdditionalTerms(e.target.value)} maxLength={2000} />
              </div>
            </div>
          </div>
        </Section>

        <Section title="Pengiriman" aside={<span className="text-xs text-mute">Field * wajib sebelum diajukan · estimasi ongkir hanya acuan, tidak masuk total</span>}>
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

          {terms === "FRANCO" ? (
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <Field id="f-r-company" label="Nama perusahaan recipient" required value={recipient.recipientCompany} onChange={(v) => setR({ recipientCompany: v })} />
              <Field id="f-r-pic" label="Nama PIC recipient" required value={recipient.recipientPic} onChange={(v) => setR({ recipientPic: v })} />
              <Field id="f-r-phone" label="Telepon recipient" required type="tel" value={recipient.recipientPhone} onChange={(v) => setR({ recipientPhone: v })} />
              <div className="md:col-span-3">
                <label htmlFor="f-r-address" className="field-label">Alamat lengkap<span className="text-bad"> *</span></label>
                <textarea id="f-r-address" className="input" rows={2} value={recipient.address} onChange={(e) => setR({ address: e.target.value })} maxLength={500} />
              </div>
              <Field
                id="f-r-city"
                label="Kota"
                required
                list="f-city-list"
                value={recipient.city}
                onChange={(v) => {
                  setR({ city: v });
                  setRateId("");
                }}
              />
              <datalist id="f-city-list">
                {cities.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <Field id="f-r-province" label="Provinsi" value={recipient.province} onChange={(v) => setR({ province: v })} />
              <Field id="f-r-postal" label="Kode pos" value={recipient.postalCode} onChange={(v) => setR({ postalCode: v })} />
              <div className="md:col-span-3">
                <label htmlFor="f-r-notes" className="field-label">Catatan pengiriman</label>
                <textarea id="f-r-notes" className="input" rows={2} value={recipient.notes} onChange={(e) => setR({ notes: e.target.value })} maxLength={1000} />
              </div>
              <div className="md:col-span-3">
                <label htmlFor="f-rate" className="field-label">Tarif acuan ongkir (opsional) · berat total {weightKg.toLocaleString("id-ID")} kg</label>
                <select id="f-rate" className="input" value={rateId} onChange={(e) => setRateId(e.target.value)} disabled={!cityKey}>
                  <option value="">{cityKey ? "Tanpa tarif acuan" : recipient.city ? "Belum ada tarif untuk kota ini" : "Isi kota dulu"}</option>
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
              </div>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <Field id="f-r-handover" label="Titik serah" required value={recipient.handoverPoint} onChange={(v) => setR({ handoverPoint: v })} placeholder="mis. WH Jakarta (Cakung)" className="md:col-span-3" />
              <Field id="f-r-company" label="Nama perusahaan recipient (pengambil)" required value={recipient.recipientCompany} onChange={(v) => setR({ recipientCompany: v })} />
              <Field id="f-r-pic" label="Nama PIC recipient" required value={recipient.recipientPic} onChange={(v) => setR({ recipientPic: v })} />
              <Field id="f-r-phone" label="Telepon" type="tel" value={recipient.recipientPhone} onChange={(v) => setR({ recipientPhone: v })} />
              <div className="md:col-span-3">
                <label htmlFor="f-r-notes" className="field-label">Catatan</label>
                <textarea id="f-r-notes" className="input" rows={2} value={recipient.notes} onChange={(e) => setR({ notes: e.target.value })} maxLength={1000} />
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
        {credit?.warn && (
          <div className="callout callout-warn">
            <strong>Credit limit di atas {CREDIT_WARN_PCT}%.</strong> Piutang + nilai Quotation ini {formatRupiah(credit.exposure)}
            {credit.pct !== null ? ` = ${credit.pct.toLocaleString("id-ID")}% dari limit ${formatRupiah(credit.limit)}` : " (customer belum punya limit)"}. Hanya
            peringatan untuk approver.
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
            {gaps.length > 0 && <p className="mt-1.5 text-xs text-warn">Belum bisa diajukan: {gaps.join(", ")}. Draf tetap bisa disimpan.</p>}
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
