"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { linkRfqCustomerAction } from "@/app/(app)/rfq/actions";

/** SSS menghubungkan RFQ customer baru ke customer Odoo (setelah terdaftar). Dicek ulang di server. */
export function RfqLinkCustomer({
  rfqId,
  customers,
  suggestedId,
}: {
  rfqId: string;
  customers: readonly { id: string; name: string; city: string }[];
  /** Customer Odoo yang namanya mirip prospek (bila ada), dipilih di awal. */
  suggestedId?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [customerId, setCustomerId] = useState(suggestedId ?? "");
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="rfq-link-customer" className="field-label !mb-0">Hubungkan ke customer Odoo</label>
      <select id="rfq-link-customer" className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
        <option value="">Pilih customer yang sudah terdaftar</option>
        {customers.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name} · {c.city} · {c.id}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="btn btn-primary"
        disabled={pending || !customerId}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const res = await linkRfqCustomerAction(rfqId, customerId);
            if (!res.ok) setError(res.error ?? "Gagal.");
            else router.refresh();
          })
        }
      >
        {pending ? "Menghubungkan…" : "Hubungkan"}
      </button>
      <p className="text-xs text-mute">Setelah terhubung, Quotation bisa dibuat dengan repeat order, TOP, dan credit limit dari Odoo.</p>
      {error && <p role="alert" className="text-[13px] text-bad">{error}</p>}
    </div>
  );
}
