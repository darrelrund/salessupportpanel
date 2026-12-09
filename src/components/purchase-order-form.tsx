"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { savePurchaseOrderAction } from "@/app/(app)/purchase-orders/actions";
import { formatRupiah } from "@/lib/format";
import type { OdooProduct, PackagingCode } from "@/lib/odoo/types";
import { PackagingSelect } from "./product-picker";
import type { CustomerCreditOption } from "@/modules/credit-limit/queries";
import { comparePoToQuotation, creditCheck, hasMismatch } from "@/modules/purchase-order/rules";
import type { PurchaseOrderInput } from "@/modules/purchase-order/schema";
import type { ApprovedQuotationOption } from "@/modules/purchase-order/service";
import { TOP_LABELS, TOP_OPTIONS, type TopOption } from "@/modules/quotation/top";

type Item = { productId: string; packaging: PackagingCode | ""; qty: string; unitPrice: string };

export function PurchaseOrderForm({
  customers,
  products,
  quotations,
  today,
  documentId,
  initial,
}: {
  customers: CustomerCreditOption[];
  products: OdooProduct[];
  quotations: ApprovedQuotationOption[];
  today: string;
  documentId?: string;
  initial?: PurchaseOrderInput;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const [customerId, setCustomerId] = useState(initial?.customerId ?? "");
  const [quotationId, setQuotationId] = useState(initial?.quotationId ?? "");
  const [customerPoNumber, setCustomerPoNumber] = useState(initial?.customerPoNumber ?? "");
  const [poDate, setPoDate] = useState(initial?.poDate ?? today);
  const [deliveryDate, setDeliveryDate] = useState(initial?.requestedDeliveryDate ?? "");
  const [blanket, setBlanket] = useState(initial?.blanket ?? false);
  const [top, setTop] = useState<TopOption>(initial?.top ?? "CBD");
  const [items, setItems] = useState<Item[]>(
    initial?.items.map((i) => ({ productId: i.productId, packaging: i.packaging, qty: String(i.qty), unitPrice: String(i.unitPrice) })) ?? [],
  );
  const [mismatchNote, setMismatchNote] = useState(initial?.mismatchNote ?? "");

  const customer = customers.find((c) => c.id === customerId);
  const customerQuotations = quotations.filter((q) => q.customerId === customerId);
  const quotation = quotations.find((q) => q.id === quotationId);

  const parsedItems = items.flatMap((i) => (i.packaging ? [{ ...i, packaging: i.packaging }] : [])).map((i) => ({
    productId: i.productId,
    packaging: i.packaging,
    name: productById.get(i.productId)?.name ?? i.productId,
    qty: Number(i.qty) || 0,
    unitPrice: Number(i.unitPrice) || 0,
  }));
  const total = parsedItems.reduce((s, i) => s + Math.round(i.qty * i.unitPrice), 0);
  const issues = quotation
    ? comparePoToQuotation(
        { items: parsedItems.filter((i) => i.productId), top, poDate },
        {
          lines: quotation.lines,
          top: quotation.top,
          validityDays: quotation.validityDays,
          approvedAt: quotation.approvedAt ? new Date(quotation.approvedAt) : null,
        },
      )
    : [];
  const mismatch = hasMismatch(issues);
  const credit = customer ? creditCheck({ top, limit: customer.limit, outstanding: customer.outstanding, poTotal: total }) : null;

  function pickQuotation(id: string) {
    setQuotationId(id);
    const q = quotations.find((x) => x.id === id);
    if (!q) return;
    setTop(q.top);
    setItems(q.lines.map((l) => ({ productId: l.productId, packaging: l.packaging, qty: String(l.qty), unitPrice: String(l.netPrice) })));
  }

  const updateItem = (i: number, patch: Partial<Item>) => setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await savePurchaseOrderAction(documentId ?? null, {
        customerId,
        quotationId,
        customerPoNumber,
        poDate,
        requestedDeliveryDate: deliveryDate,
        blanket,
        top,
        items: items.map((i) => ({ productId: i.productId, packaging: i.packaging, qty: Number(i.qty) || 0, unitPrice: Number(i.unitPrice) || 0 })),
        mismatchNote,
      });
      if (!res.ok) return setError(res.error);
      router.push(`/purchase-orders/${res.id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <section className="card grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="po-customer" className="field-label">Customer</label>
          <select
            id="po-customer"
            className="input"
            value={customerId}
            onChange={(e) => {
              setCustomerId(e.target.value);
              setQuotationId("");
              setItems([]);
            }}
            required
          >
            <option value="">Pilih customer</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>{c.name} · {c.city}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="po-quotation" className="field-label">Quotation acuan (sudah disetujui)</label>
          <select id="po-quotation" className="input" value={quotationId} onChange={(e) => pickQuotation(e.target.value)} disabled={!customerId} required>
            <option value="">{customerId ? (customerQuotations.length ? "Pilih Quotation" : "Belum ada Quotation disetujui") : "Pilih customer dulu"}</option>
            {customerQuotations.map((q) => (
              <option key={q.id} value={q.id}>{q.number} · {formatRupiah(q.total)} · {TOP_LABELS[q.top]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="po-number" className="field-label">Nomor PO customer</label>
          <input id="po-number" className="input" value={customerPoNumber} onChange={(e) => setCustomerPoNumber(e.target.value)} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="po-date" className="field-label">Tanggal PO</label>
            <input id="po-date" type="date" className="input" value={poDate} onChange={(e) => setPoDate(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="po-delivery" className="field-label">Tanggal kirim diminta</label>
            <input id="po-delivery" type="date" className="input" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} />
          </div>
        </div>
        <div>
          <label htmlFor="po-top" className="field-label">TOP di PO</label>
          <select id="po-top" className="input" value={top} onChange={(e) => setTop(e.target.value as TopOption)}>
            {TOP_OPTIONS.map((t) => (
              <option key={t} value={t}>{TOP_LABELS[t]}</option>
            ))}
          </select>
        </div>
        <label className="flex min-h-8 items-center gap-2 self-end text-[13.5px]">
          <input type="checkbox" className="h-4 w-4 accent-[var(--acc)]" checked={blanket} onChange={(e) => setBlanket(e.target.checked)} />
          Blanket PO (jadwal kirim dikonfirmasi bertahap)
        </label>
      </section>

      <section className="card">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="section-title">Item sesuai PO customer</h2>
          <span className="text-xs text-mute">Terisi dari Quotation; ubah sesuai dokumen PO</span>
        </div>
        {items.length === 0 ? (
          <p className="text-[13.5px] text-mute">Pilih Quotation acuan untuk mengisi item.</p>
        ) : (
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="tbl tbl-compact min-w-[820px]">
              <thead>
                <tr>
                  <th className="min-w-[240px]">Produk</th>
                  <th className="w-36">Kemasan</th>
                  <th className="w-24">Qty</th>
                  <th className="w-40">Harga / kemasan</th>
                  <th className="num w-36">Subtotal</th>
                  <th className="w-10"><span className="sr-only">Hapus</span></th>
                </tr>
              </thead>
              <tbody>
                {items.map((it, i) => (
                  <tr key={i} className="align-top">
                    <td>
                      <select
                        aria-label={`Produk baris ${i + 1}`}
                        className="input input-sm"
                        value={it.productId}
                        onChange={(e) => {
                          const np = productById.get(e.target.value);
                          updateItem(i, { productId: e.target.value, packaging: np?.packagings.includes(it.packaging as PackagingCode) ? it.packaging : (np?.packagings[0] ?? "") });
                        }}
                        required
                      >
                        <option value="">Pilih produk</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>{p.code} · {p.name}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <PackagingSelect packagings={productById.get(it.productId)?.packagings} value={it.packaging} onChange={(packaging) => updateItem(i, { packaging })} label={`baris ${i + 1}`} />
                    </td>
                    <td><input aria-label={`Qty baris ${i + 1}`} type="number" min="0" step="any" className="input input-sm" value={it.qty} onChange={(e) => updateItem(i, { qty: e.target.value })} required /></td>
                    <td><input aria-label={`Harga baris ${i + 1}`} type="number" min="0" step="1" className="input input-sm" value={it.unitPrice} onChange={(e) => updateItem(i, { unitPrice: e.target.value })} required /></td>
                    <td className="num pt-[14px] font-semibold">{formatRupiah(Math.round((Number(it.qty) || 0) * (Number(it.unitPrice) || 0)))}</td>
                    <td>
                      <button type="button" className="btn btn-sm btn-ghost text-mute hover:text-bad" onClick={() => setItems((p) => p.filter((_, idx) => idx !== i))} disabled={items.length === 1} aria-label={`Hapus baris ${i + 1}`}>✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-3 flex items-center justify-between">
          <button type="button" className="btn btn-sm" onClick={() => setItems((p) => [...p, { productId: "", packaging: "", qty: "1", unitPrice: "" }])} disabled={!quotation}>+ Tambah baris</button>
          <span className="text-[15px] font-bold tabular-nums">Total {formatRupiah(total)}</span>
        </div>
      </section>

      {quotation && (
        <section className={`card ${mismatch ? "border-warn/50" : ""}`}>
          <h2 className="section-title mb-2">Cek PO vs Quotation {quotation.number}</h2>
          {issues.length === 0 ? (
            <p className="text-[13.5px] text-acc">Sesuai: produk, harga, dan TOP sama dengan Quotation.</p>
          ) : (
            <ul className="flex flex-col gap-1 text-[13.5px]">
              {issues.map((iss, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className={`pill pill-plain ${iss.severity === "mismatch" ? "pill-warn" : ""}`}>{iss.severity === "mismatch" ? "Selisih" : "Info"}</span>
                  {iss.message}
                </li>
              ))}
            </ul>
          )}
          {mismatch && (
            <div className="mt-3">
              <label htmlFor="po-mismatch" className="field-label">Penjelasan selisih / hasil koordinasi dengan customer (wajib sebelum diajukan)</label>
              <textarea id="po-mismatch" className="input" rows={2} value={mismatchNote} onChange={(e) => setMismatchNote(e.target.value)} maxLength={2000} />
            </div>
          )}
        </section>
      )}

      {credit && (
        <section className={`card ${credit.over ? "border-bad/50" : ""}`}>
          <h2 className="section-title mb-2">Cek credit limit</h2>
          {!credit.applicable ? (
            <p className="text-[13.5px] text-mute">TOP CBD: tidak memakai credit limit.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
              <div><div className="text-mute">Limit</div><div className="font-semibold tabular-nums">{formatRupiah(credit.limit)}</div></div>
              <div><div className="text-mute">Piutang berjalan</div><div className="font-semibold tabular-nums">{formatRupiah(credit.outstanding)}</div></div>
              <div><div className="text-mute">Piutang + PO ini</div><div className={`font-semibold tabular-nums ${credit.over ? "text-bad" : ""}`}>{formatRupiah(credit.exposure)}</div></div>
              <div>
                <div className="text-mute">Status</div>
                <span className={`pill ${credit.over ? "pill-bad" : "pill-acc"}`}>{credit.over ? `Lewat ${formatRupiah(credit.exposure - credit.limit)}` : "Dalam limit"}</span>
              </div>
            </div>
          )}
          {credit.over && <p className="mt-2 text-xs text-mute">Tetap bisa diajukan. Leader SS memutuskan; Sales bisa mengajukan kenaikan limit dari halaman PO.</p>}
        </section>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {error && <p role="alert" className="mr-auto text-[13px] text-bad">{error}</p>}
        <button type="button" className="btn" onClick={() => router.back()} disabled={pending}>Batal</button>
        <button type="submit" className="btn btn-primary" disabled={pending || !quotation}>{pending ? "Menyimpan…" : "Simpan draf"}</button>
      </div>
      <p className="text-xs text-mute">Jalur approval: Leader SS (approval Sales Order). Nilai sebelum PPN.</p>
    </form>
  );
}
