"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { followupAction } from "@/app/(app)/documents/actions";

/** Tombol langkah setelah approval (Kirim / Arsip). Personel yang mengklik; sistem tidak mengirim sendiri. */
export function FollowupPanel({
  documentId,
  step,
  title,
  actionLabel,
  hint,
  withNote,
}: {
  documentId: string;
  step: "SEND" | "ARCHIVE";
  title: string;
  actionLabel: string;
  hint?: React.ReactNode;
  withNote?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  return (
    <section aria-label={title} className="card border-acc/40 shadow-[0_0_0_3px_var(--acc-soft)]">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {hint && <div className="mt-1 text-[13px] text-mute">{hint}</div>}
      {withNote && (
        <>
          <label htmlFor={`fu-note-${step}`} className="field-label mt-3">Catatan (opsional, mis. dikirim via email ke …)</label>
          <textarea id={`fu-note-${step}`} className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
        </>
      )}
      {error && <p role="alert" className="mt-2 text-[13px] text-bad">{error}</p>}
      <div className="mt-3">
        <button
          type="button"
          className="btn btn-primary"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              setError(null);
              const res = await followupAction({ documentId, step, note });
              if (!res.ok) setError(res.error);
              else router.refresh();
            })
          }
        >
          {pending ? "Memproses…" : actionLabel}
        </button>
      </div>
    </section>
  );
}
