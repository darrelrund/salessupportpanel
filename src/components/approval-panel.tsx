"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { approvalAction } from "@/app/(app)/documents/actions";

type Action = "APPROVE" | "REJECT" | "RETURN";

const CONFIG: Record<Action, { label: string; className: string; noteRequired: boolean }> = {
  APPROVE: { label: "Setujui", className: "btn-primary", noteRequired: false },
  RETURN: { label: "Kembalikan", className: "btn-warning", noteRequired: true },
  REJECT: { label: "Tolak", className: "btn-danger", noteRequired: true },
};

export function ApprovalPanel({ documentId, stepLabel }: { documentId: string; stepLabel: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  function act(action: Action) {
    setError(null);
    // Cek di UI hanya untuk kenyamanan; catatan wajib juga divalidasi di server.
    if (CONFIG[action].noteRequired && !note.trim()) {
      setError("Catatan wajib diisi untuk Kembalikan atau Tolak.");
      document.getElementById("approval-note")?.focus();
      return;
    }
    startTransition(async () => {
      const res = await approvalAction({ documentId, action, note });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setNote("");
      router.refresh();
    });
  }

  return (
    <section aria-label="Keputusan approval" className="card border-acc/40 shadow-[0_0_0_3px_var(--acc-soft)]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-semibold">Keputusan Anda</h2>
        <span className="text-[12.5px] text-mute">{stepLabel}</span>
      </div>
      <label htmlFor="approval-note" className="field-label mt-3">
        Catatan keputusan <span className="font-normal">(wajib bila Kembalikan atau Tolak)</span>
      </label>
      <textarea
        id="approval-note"
        className="input"
        rows={3}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={2000}
        aria-invalid={!!error}
      />
      {error && <p role="alert" className="mt-2 text-[13px] text-bad">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {(["APPROVE", "RETURN", "REJECT"] as Action[]).map((a) => (
          <button key={a} type="button" className={`btn ${CONFIG[a].className}`} onClick={() => act(a)} disabled={pending}>
            {pending ? "Memproses…" : CONFIG[a].label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-mute">Tidak ada approve massal atau otomatis. Keputusan tercatat di jejak audit.</p>
    </section>
  );
}
