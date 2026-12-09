"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { createRfqAction } from "@/app/(app)/rfq/actions";
import { formatRupiah } from "@/lib/format";
import type { PackagingCode } from "@/lib/odoo";
import { initialPrice } from "@/modules/quotation/pricing";
import type { QuotationFormOptions } from "@/modules/quotation/queries";
import { quotationGaps, SPECIAL_TYPES, type SpecialType } from "@/modules/quotation/rules";
import { isTopException, TOP_LABELS, TOP_OPTIONS, type TopOption } from "@/modules/quotation/top";
import { discountForTarget, withDeliveryDefaults } from "@/modules/rfq/rules";
import type { Prospect } from "@/modules/rfq/schema";
import { shippingCities } from "@/modules/shipping/calc";
import { DELIVERY_LABELS, DELIVERY_TERMS, type DeliveryTerms } from "@/modules/shipping/schema";
import { Field } from "./form-field";
import { PackagingSelect, ProductPicker } from "./product-picker";

type Item = { productId: string; packaging: PackagingCode | ""; qty: string; targetPrice: string };
const emptyItem = (): Item => ({ productId: "", packaging: "", qty: "1", targetPrice: "" });

const EMPTY_PROSPECT: Prospect = { companyName: "", city: "", address: "", picName: "", picPhone: "", picEmail: "" };
const EMPTY_RECIPIENT = {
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

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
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

/**
 * Form RFQ untuk Sales: semua data yang dibutuhkan SSS untuk membuat Quotation yang siap diajukan.
 * Customer dari Odoo, atau customer baru (prospek) yang nanti didaftarkan SSS. Validasi diulang di server.
 */
export function RfqForm({ options, defaultCustomerId }: { options: QuotationFormOptions; defaultCustomerId?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const cities = useMemo(() => shippingCities(options.shippingRates), [options.shippingRates]);
  const productById = useMemo(() => new Map(options.products.map((p) => [p.id, p])), [options.products]);

  const [mode, setMode] = useState<"odoo" | "prospect">("odoo");
  const [customerId, setCustomerId] = useState(options.customers.find((c) => c.id === defaultCustomerId)?.id ?? "");
  const [prospect, setProspect] = useState<Prospect>(EMPTY_PROSPECT);
  const [items, setItems] = useState<Item[]>([emptyItem()]);
  const [top, setTop] = useState<TopOption>("CBD");
  const [picEmail, setPicEmail] = useState("");
  const [picCc, setPicCc] = useState("");
  const [terms, setTerms] = useState<DeliveryTerms>("FRANCO");
  const [recipient, setRecipient] = useState(EMPTY_RECIPIENT);
  const [deliveryTime, setDeliveryTime] = useState("");
  const [specialTypes, setSpecialTypes] = useState<SpecialType[]>([]);
  const [neededBy, setNeededBy] = useState("");
  const [notes, setNotes] = useState("");

  const isProspect = mode === "prospect";
  const customer = isProspect ? undefined : options.customers.find((c) => c.id === customerId);
  const topException = isProspect ? top !== "CBD" : !!customer && isTopException(top, customer.repeatOrderCount);
  const setR = (patch: Partial<typeof EMPTY_RECIPIENT>) => setRecipient((r) => ({ ...r, ...patch }));
  const setP = (patch: Partial<Prospect>) => setProspect((p) => ({ ...p, ...patch }));

  // Isian kosong diisi dari data customer (sama seperti server), supaya kekurangan yang tampil = yang dicek server.
  const customerForDefaults = isProspect
    ? prospect.companyName
      ? { name: prospect.companyName, address: prospect.address, city: prospect.city }
      : null
    : customer
      ? { name: customer.name, address: customer.address, city: customer.city }
      : null;
  const delivery = withDeliveryDefaults({ terms, ...recipient }, customerForDefaults);
  const gaps = quotationGaps({ items: items.filter((i) => i.productId), delivery });

  function updateItem(i: number, patch: Partial<Item>) {
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = {
      ...(isProspect ? { prospect } : { customerId }),
      items: items.map((i) => ({
        productId: i.productId,
        packaging: i.packaging,
        qty: Number(i.qty),
        targetPrice: i.targetPrice ? Number(i.targetPrice) : undefined,
      })),
      top,
      pic: { email: picEmail, cc: picCc },
      delivery: { terms, ...recipient },
      deliveryTime,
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
      <Section title="Customer & PIC">
        <fieldset className="mb-4">
          <legend className="sr-only">Jenis customer</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {(
              [
                ["odoo", "Customer di Odoo"],
                ["prospect", "Customer baru (belum di Odoo)"],
              ] as const
            ).map(([m, label]) => (
              <label key={m} className="flex min-h-8 items-center gap-2 text-[13.5px]">
                <input type="radio" name="r-mode" className="h-4 w-4 accent-[var(--acc)]" checked={mode === m} onChange={() => setMode(m)} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        {isProspect ? (
          <div className="grid gap-4 md:grid-cols-3">
            <Field id="r-p-company" label="Nama perusahaan" required value={prospect.companyName} onChange={(v) => setP({ companyName: v })} className="md:col-span-2" />
            <Field id="r-p-city" label="Kota" required list="r-cities" value={prospect.city} onChange={(v) => setP({ city: v })} />
            <div className="md:col-span-3">
              <label htmlFor="r-p-address" className="field-label">Alamat perusahaan<span className="text-bad"> *</span></label>
              <textarea id="r-p-address" className="input" rows={2} value={prospect.address} onChange={(e) => setP({ address: e.target.value })} maxLength={500} />
            </div>
            <Field id="r-p-pic" label="Nama PIC" required value={prospect.picName} onChange={(v) => setP({ picName: v })} />
            <Field id="r-p-phone" label="Telepon PIC" required type="tel" value={prospect.picPhone} onChange={(v) => setP({ picPhone: v })} />
            <Field id="r-p-email" label="Email PIC" type="email" value={prospect.picEmail} onChange={(v) => setP({ picEmail: v })} />
            <p className="callout callout-info text-[13px] md:col-span-3">
              SSS akan membuat Pendaftaran Customer dari data ini (butuh NIB, NPWP, dan SPPKP bila PKP). Quotation dibuat setelah
              customer terdaftar di Odoo; TOP customer baru standarnya CBD.
            </p>
          </div>
        ) : (
          <div>
            <label htmlFor="r-customer" className="field-label">Customer (dari Odoo)</label>
            <select id="r-customer" className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)} required={!isProspect}>
              <option value="">Pilih customer</option>
              {options.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.city} · {c.repeatOrderCount} repeat order
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field id="r-pic-email" label="Email PIC penerima Quotation" type="email" value={picEmail} onChange={setPicEmail} placeholder="pic@customer.co.id" />
          <Field id="r-pic-cc" label="Cc (pisahkan dengan koma)" value={picCc} onChange={setPicCc} placeholder="purchasing@customer.co.id" />
        </div>
      </Section>

      <Section title="Produk yang diminta" aside={<span className="text-xs text-mute">Diskon &gt; 35% = Quotation khusus (sampai CCO), &gt; 50% sampai CEO</span>}>
        <div className="-mx-5 overflow-x-auto px-5">
          <table className="tbl tbl-compact min-w-[900px]">
            <thead>
              <tr>
                <th className="min-w-[300px]">Produk</th>
                <th className="w-36">Kemasan</th>
                <th className="w-24">Qty</th>
                <th className="w-44">Harga target / kemasan (opsional)</th>
                <th className="num w-28">Setara diskon</th>
                <th className="w-10"><span className="sr-only">Hapus</span></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, i) => {
                const p = productById.get(item.productId);
                const list = p && item.packaging ? initialPrice(p.pricePerLiter, item.packaging) : 0;
                const disc = list ? discountForTarget(list, Number(item.targetPrice) || undefined) : 0;
                const label = `baris ${i + 1}`;
                return (
                  <tr key={i} className="align-top">
                    <td>
                      <ProductPicker
                        products={options.products}
                        productId={item.productId}
                        label={label}
                        onChange={(id) => {
                          const np = productById.get(id);
                          updateItem(i, { productId: id, packaging: np ? (np.packagings.includes(item.packaging as PackagingCode) ? item.packaging : (np.packagings[0] ?? "")) : "" });
                        }}
                      />
                    </td>
                    <td>
                      <PackagingSelect packagings={p?.packagings} value={item.packaging} onChange={(packaging) => updateItem(i, { packaging })} label={label} />
                      {list > 0 && <div className="mt-1 text-xs text-mute">harga awal {formatRupiah(list)}</div>}
                    </td>
                    <td>
                      <input aria-label={`Qty ${label}`} type="number" min="1" step="1" className="input input-sm" value={item.qty} onChange={(e) => updateItem(i, { qty: e.target.value })} required />
                    </td>
                    <td>
                      <input aria-label={`Harga target ${label}`} type="number" min="0" step="1" className="input input-sm" value={item.targetPrice} onChange={(e) => updateItem(i, { targetPrice: e.target.value })} placeholder="harga awal" />
                    </td>
                    <td className={`num pt-[14px] ${disc > 35 ? "font-semibold text-special" : ""}`}>{disc > 0 ? `${disc}%` : "—"}</td>
                    <td>
                      <button type="button" className="btn btn-sm btn-ghost text-mute hover:text-bad" onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== i))} disabled={items.length === 1} aria-label={`Hapus ${label}`}>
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
      </Section>

      <Section title="Syarat">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="r-top" className="field-label">TOP yang diminta</label>
            <select id="r-top" className="input" value={top} onChange={(e) => setTop(e.target.value as TopOption)}>
              {TOP_OPTIONS.map((t) => (
                <option key={t} value={t}>{TOP_LABELS[t]}</option>
              ))}
            </select>
            {topException && (
              <p className="mt-1 text-xs text-warn">
                Di luar standar: {isProspect ? "customer baru" : `customer baru ${customer?.repeatOrderCount} repeat order`} (standar CBD).
              </p>
            )}
          </div>
          <Field id="r-delivery-time" label="Delivery time" value={deliveryTime} onChange={setDeliveryTime} placeholder="mis. 7 hari kerja setelah PO" />
          <div>
            <label htmlFor="r-needed" className="field-label">Dibutuhkan paling lambat (opsional)</label>
            <input id="r-needed" type="date" className="input" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} />
          </div>
          <fieldset className="sm:col-span-3">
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
          <div className="sm:col-span-3">
            <label htmlFor="r-notes" className="field-label">Catatan untuk SSS (opsional)</label>
            <textarea id="r-notes" className="input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
          </div>
        </div>
      </Section>

      <Section title="Pengiriman" aside={<span className="text-xs text-mute">Field * wajib · yang kosong diisi dari data customer</span>}>
        <fieldset>
          <legend className="field-label">Syarat pengiriman</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {DELIVERY_TERMS.map((t) => (
              <label key={t} className="flex min-h-8 items-center gap-2 text-[13.5px]">
                <input type="radio" name="r-terms" className="h-4 w-4 accent-[var(--acc)]" checked={terms === t} onChange={() => setTerms(t)} />
                {DELIVERY_LABELS[t]}
              </label>
            ))}
          </div>
        </fieldset>
        {terms === "FRANCO" ? (
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <Field id="r-r-company" label="Nama perusahaan recipient" required value={recipient.recipientCompany} onChange={(v) => setR({ recipientCompany: v })} placeholder={delivery.recipientCompany} />
            <Field id="r-r-pic" label="Nama PIC recipient" required value={recipient.recipientPic} onChange={(v) => setR({ recipientPic: v })} />
            <Field id="r-r-phone" label="Telepon recipient" required type="tel" value={recipient.recipientPhone} onChange={(v) => setR({ recipientPhone: v })} />
            <div className="md:col-span-3">
              <label htmlFor="r-r-address" className="field-label">Alamat lengkap<span className="text-bad"> *</span></label>
              <textarea id="r-r-address" className="input" rows={2} value={recipient.address} onChange={(e) => setR({ address: e.target.value })} placeholder={delivery.address} maxLength={500} />
            </div>
            <Field id="r-r-city" label="Kota" required list="r-cities" value={recipient.city} onChange={(v) => setR({ city: v })} placeholder={delivery.city} />
            <Field id="r-r-province" label="Provinsi" value={recipient.province} onChange={(v) => setR({ province: v })} />
            <Field id="r-r-postal" label="Kode pos" value={recipient.postalCode} onChange={(v) => setR({ postalCode: v })} />
            <div className="md:col-span-3">
              <label htmlFor="r-r-notes" className="field-label">Catatan pengiriman</label>
              <textarea id="r-r-notes" className="input" rows={2} value={recipient.notes} onChange={(e) => setR({ notes: e.target.value })} maxLength={1000} />
            </div>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <Field id="r-r-handover" label="Titik serah" required value={recipient.handoverPoint} onChange={(v) => setR({ handoverPoint: v })} placeholder="mis. WH Jakarta (Cakung)" className="md:col-span-3" />
            <Field id="r-r-company" label="Nama perusahaan recipient (pengambil)" required value={recipient.recipientCompany} onChange={(v) => setR({ recipientCompany: v })} placeholder={delivery.recipientCompany} />
            <Field id="r-r-pic" label="Nama PIC recipient" required value={recipient.recipientPic} onChange={(v) => setR({ recipientPic: v })} />
            <Field id="r-r-phone" label="Telepon" type="tel" value={recipient.recipientPhone} onChange={(v) => setR({ recipientPhone: v })} />
            <div className="md:col-span-3">
              <label htmlFor="r-r-notes" className="field-label">Catatan</label>
              <textarea id="r-r-notes" className="input" rows={2} value={recipient.notes} onChange={(e) => setR({ notes: e.target.value })} maxLength={1000} />
            </div>
          </div>
        )}
        <datalist id="r-cities">
          {cities.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </Section>

      {gaps.length > 0 && (
        <div className="callout callout-warn">
          <strong>Belum bisa dikirim:</strong> {gaps.join(", ")}.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {error && <p role="alert" className="mr-auto text-[13px] text-bad">{error}</p>}
        <button type="button" className="btn" onClick={() => router.back()} disabled={pending}>Batal</button>
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Mengirim…" : "Kirim RFQ ke Sales Support"}</button>
      </div>
    </form>
  );
}
