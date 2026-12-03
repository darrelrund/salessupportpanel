"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { sendRfqReplyAction } from "@/app/(app)/rfq/actions";
import {
  REPLY_MAX_LENGTH,
  REPLY_TEMPLATES,
  renderReply,
  type ReplyContext,
  type ReplyTemplateKey,
} from "@/modules/rfq/reply-templates";

/**
 * Form balasan ke Sales dari template. Teks terisi otomatis dari data RFQ, bisa diedit, lalu dikirim
 * (RFQ baru: sekaligus diterima). Server memvalidasi ulang hak & template.
 */
export function RfqReplyComposer({
  rfqId,
  mode,
  templates,
  context,
  defaultTarget,
  salesName,
}: {
  rfqId: string;
  /** "accept" = RFQ masih baru: kirim balasan sekaligus menerima RFQ. */
  mode: "accept" | "reply";
  templates: ReplyTemplateKey[];
  context: Omit<ReplyContext, "target">;
  /** Default target draf Quotation (YYYY-MM-DD), 1 hari kerja dari sekarang. */
  defaultTarget: string;
  salesName: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [template, setTemplate] = useState<ReplyTemplateKey>(templates[0]!);
  const [target, setTarget] = useState(defaultTarget);
  /** null = teks mengikuti template; string = sudah diedit SSS. */
  const [edited, setEdited] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const generated = renderReply(template, { ...context, target });
  const body = edited ?? generated;
  const usesTarget = template === "ACCEPTED" || (template === "PROGRESS" && !context.quotation);

  async function copy() {
    try {
      await navigator.clipboard.writeText(body);
      setNotice("Teks disalin. Bisa ditempel ke WA / email.");
    } catch {
      setNotice("Browser menolak menyalin. Pilih teks lalu salin manual.");
    }
  }

  function send() {
    setError(null);
    setNotice(null);
    if (!body.trim()) return setError("Isi balasan wajib diisi.");
    startTransition(async () => {
      const res = await sendRfqReplyAction(rfqId, template, body);
      if (!res.ok) return setError(res.error);
      setEdited(null);
      setNotice(res.accepted ? "RFQ diterima dan balasan terkirim ke Sales." : "Balasan terkirim ke Sales.");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
        <div>
          <span className="field-label">Template</span>
          <div role="radiogroup" aria-label="Template balasan" className="flex flex-wrap gap-1.5">
            {templates.map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={template === k}
                title={REPLY_TEMPLATES[k].description}
                onClick={() => {
                  setTemplate(k);
                  setEdited(null);
                }}
                className={`rounded-md border px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                  template === k ? "border-acc bg-acc-soft text-acc" : "border-line bg-card hover:border-acc"
                }`}
              >
                {REPLY_TEMPLATES[k].label}
              </button>
            ))}
          </div>
        </div>
        {usesTarget && (
          <div>
            <label htmlFor="rfq-target" className="field-label">Target draf Quotation</label>
            <input
              id="rfq-target"
              type="date"
              className="input input-sm"
              value={target}
              onChange={(e) => {
                setTarget(e.target.value);
                setEdited(null);
              }}
            />
          </div>
        )}
      </div>

      <div>
        <div className="mb-1 flex items-baseline justify-between gap-2">
          <label htmlFor="rfq-reply-body" className="field-label !mb-0">
            Pesan untuk <span className="font-semibold text-ink">{salesName}</span>
          </label>
          {edited !== null && (
            <button type="button" className="text-[12px] font-medium text-acc hover:underline" onClick={() => setEdited(null)}>
              Kembalikan ke template
            </button>
          )}
        </div>
        <textarea
          id="rfq-reply-body"
          className="input max-h-[60vh] min-h-40 font-[inherit] leading-relaxed [field-sizing:content]"
          rows={Math.min(22, body.split("\n").length + 3)}
          value={body}
          maxLength={REPLY_MAX_LENGTH}
          onChange={(e) => setEdited(e.target.value)}
        />
        <p className="mt-1 text-[12px] text-mute">
          {body.includes("[") ? "Lengkapi bagian dalam [kurung siku] sebelum mengirim. " : ""}
          Balasan tersimpan di RFQ ini dan langsung terlihat oleh Sales. Kirim email / WA otomatis menyusul (Fase 2); pakai{" "}
          <em>Salin teks</em> bila perlu kirim manual.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <div aria-live="polite" className="mr-auto text-[13px]">
          {error && <span role="alert" className="text-bad">{error}</span>}
          {!error && notice && <span className="text-acc">{notice}</span>}
        </div>
        <button type="button" className="btn" onClick={copy} disabled={pending}>Salin teks</button>
        <button type="button" className="btn btn-primary" onClick={send} disabled={pending}>
          {pending ? "Mengirim…" : mode === "accept" ? "Terima RFQ & kirim balasan" : "Kirim balasan"}
        </button>
      </div>
    </div>
  );
}
