"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cancelRfqAction } from "@/app/(app)/rfq/actions";

/** Aksi RFQ sesuai hak pengguna (dicek ulang di server). */
export function RfqActions({
  rfqId,
  canAccept,
  canQuote,
  canCancel,
  quoteLockedReason,
  registerHref,
}: {
  rfqId: string;
  canAccept: boolean;
  canQuote: boolean;
  canCancel: boolean;
  /** Alasan "Buat Quotation" belum bisa (mis. RFQ customer baru belum terhubung ke Odoo). */
  quoteLockedReason?: string | null;
  /** Link "Buat Pendaftaran Customer" untuk RFQ customer baru. */
  registerHref?: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) setError(res.error ?? "Gagal.");
      else {
        setCancelling(false);
        router.refresh();
      }
    });

  if (!canAccept && !canQuote && !canCancel && !quoteLockedReason && !registerHref) return null;
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        {canCancel && !cancelling && (
          <button type="button" className="btn btn-danger" onClick={() => setCancelling(true)} disabled={pending}>Batalkan RFQ</button>
        )}
        {canAccept && (
          // Menerima RFQ = membalas penerimaan ke Sales (SOP), lewat form "Balasan ke Sales" di halaman ini.
          <a href="#balas" className="btn btn-primary">Terima &amp; balas ↓</a>
        )}
        {registerHref && <Link href={registerHref} className="btn btn-primary">Buat Pendaftaran Customer</Link>}
        {canQuote && <Link href={`/quotations/new?rfq=${rfqId}`} className="btn btn-primary">Buat Quotation dari RFQ</Link>}
        {!canQuote && quoteLockedReason && (
          <button type="button" className="btn" disabled title={quoteLockedReason}>
            Buat Quotation dari RFQ
          </button>
        )}
      </div>
      {cancelling && (
        <div className="card flex w-full max-w-md flex-col gap-2 !p-3">
          <label htmlFor="rfq-cancel" className="field-label !mb-0">Alasan pembatalan (wajib)</label>
          <textarea id="rfq-cancel" className="input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={2000} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-sm" onClick={() => setCancelling(false)} disabled={pending}>Tidak jadi</button>
            <button
              type="button"
              className="btn btn-sm btn-danger"
              disabled={pending}
              onClick={() => {
                if (!reason.trim()) return setError("Alasan pembatalan wajib diisi.");
                run(() => cancelRfqAction(rfqId, reason));
              }}
            >
              Batalkan RFQ
            </button>
          </div>
        </div>
      )}
      {!canQuote && quoteLockedReason && <p className="max-w-xs text-right text-[12.5px] text-mute">{quoteLockedReason}</p>}
      {error && <p role="alert" className="text-[13px] text-bad">{error}</p>}
    </div>
  );
}
