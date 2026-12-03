"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveCreditLimitAction } from "@/app/(app)/credit-limits/actions";
import { formatRupiah } from "@/lib/format";
import type { CustomerCreditOption } from "@/modules/credit-limit/queries";
import type { CreditLimitInput } from "@/modules/credit-limit/schema";
import { TOP_LABELS, TOP_OPTIONS, type TopOption } from "@/modules/quotation/top";

export function CreditLimitForm({
  customers,
  documentId,
  initial,
}: {
  customers: CustomerCreditOption[];
  documentId?: string;
  initial?: Partial<CreditLimitInput>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState(initial?.customerId ?? "");
  const [requestedLimit, setRequestedLimit] = useState(initial?.requestedLimit ? String(initial.requestedLimit) : "");
  const [requestedTop, setRequestedTop] = useState<TopOption>(initial?.requestedTop ?? "NET30");
  const [reason, setReason] = useState(initial?.reason ?? "");
  const c = customers.find((x) => x.id === customerId);
  const increase = c && Number(requestedLimit) ? Number(requestedLimit) - c.limit : null;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await saveCreditLimitAction(documentId ?? null, {
        customerId,
        requestedLimit: Number(requestedLimit),
        requestedTop,
        reason,
        sourcePurchaseOrderId: initial?.sourcePurchaseOrderId,
      });
      if (!res.ok) return setError(res.error);
      router.push(`/credit-limits/${res.id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <section className="card grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <label htmlFor="cl-customer" className="field-label">Customer (dari Odoo)</label>
          <select id="cl-customer" className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
            <option value="">Pilih customer</option>
            {customers.map((o) => (
              <option key={o.id} value={o.id}>{o.name} · {o.city}</option>
            ))}
          </select>
        </div>
        {c && (
          <div className="grid grid-cols-2 gap-3 rounded-lg bg-soft px-4 py-3 text-[13px] md:col-span-2 md:grid-cols-4">
            <div>
              <div className="text-mute">Limit sekarang</div>
              <div className="font-semibold tabular-nums">{c.limit > 0 ? formatRupiah(c.limit) : "Belum ada (CBD)"}</div>
              {c.limitSource === "app" && <div className="text-xs text-mute">disetujui di aplikasi</div>}
            </div>
            <div><div className="text-mute">Piutang berjalan</div><div className="font-semibold tabular-nums">{formatRupiah(c.outstanding)}</div></div>
            <div><div className="text-mute">Order 12 bulan</div><div className="font-semibold tabular-nums">{c.orderCount12m}× · {formatRupiah(c.orderValue12m)}</div></div>
            <div><div className="text-mute">Repeat order</div><div className="font-semibold tabular-nums">{c.repeatOrderCount}</div></div>
          </div>
        )}
        <div>
          <label htmlFor="cl-limit" className="field-label">Limit yang diajukan (Rp)</label>
          <input id="cl-limit" type="number" min="1" step="1" className="input" value={requestedLimit} onChange={(e) => setRequestedLimit(e.target.value)} required />
          {increase !== null && (
            <p className={`mt-1 text-xs ${increase > 0 ? "text-mute" : "text-warn"}`}>
              {increase > 0 ? `Naik ${formatRupiah(increase)} dari limit sekarang` : "Tidak lebih tinggi dari limit sekarang"}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="cl-top" className="field-label">TOP yang diajukan</label>
          <select id="cl-top" className="input" value={requestedTop} onChange={(e) => setRequestedTop(e.target.value as TopOption)}>
            {TOP_OPTIONS.map((t) => (
              <option key={t} value={t}>{TOP_LABELS[t]}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <label htmlFor="cl-reason" className="field-label">Alasan / dasar pengajuan</label>
          <textarea id="cl-reason" className="input" rows={4} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={2000} required />
        </div>
      </section>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {error && <p role="alert" className="mr-auto text-[13px] text-bad">{error}</p>}
        <button type="button" className="btn" onClick={() => router.back()} disabled={pending}>Batal</button>
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Menyimpan…" : "Simpan draf"}</button>
      </div>
      <p className="text-xs text-mute">Jalur approval: Leader Bisnis » Leader SS » Finance. Setelah disetujui, Leader SS menyimpan limit di Odoo.</p>
    </form>
  );
}
