"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { approvalAction } from "@/app/(app)/quotations/actions";

type Action = "APPROVE" | "REJECT" | "RETURN";

const CONFIG: Record<Action, { label: string; className: string; noteRequired: boolean }> = {
  APPROVE: { label: "Setujui", className: "btn-primary", noteRequired: false },
  RETURN: { label: "Kembalikan", className: "btn-warning", noteRequired: true },
  REJECT: { label: "Tolak", className: "btn-danger", noteRequired: true },
};

export function ApprovalPanel({ documentId, stepLabel }: { documentId: string; stepLabel: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Action | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  function confirm() {
    if (!selected) return;
    setError(null);
    // Cek di UI hanya untuk kenyamanan; catatan wajib juga divalidasi di server.
    if (CONFIG[selected].noteRequired && !note.trim()) {
      setError("Catatan wajib diisi untuk Tolak atau Kembalikan.");
      return;
    }
    startTransition(async () => {
      const res = await approvalAction({ documentId, action: selected, note });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSelected(null);
      setNote("");
      router.refresh();
    });
  }

  return (
    <div className="card border-emerald-300">
      <h2 className="font-medium">Tindakan Anda: {stepLabel}</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {(Object.keys(CONFIG) as Action[]).map((a) => (
          <button
            key={a}
            type="button"
            className={`${CONFIG[a].className} ${selected === a ? "ring-2 ring-offset-2 ring-slate-400" : ""}`}
            onClick={() => {
              setSelected(a);
              setError(null);
            }}
            disabled={pending}
          >
            {CONFIG[a].label}
          </button>
        ))}
      </div>

      {selected && (
        <div className="mt-4 space-y-3">
          <label className="block">
            <span className="text-sm font-medium">
              Catatan {CONFIG[selected].noteRequired ? <span className="text-red-600">(wajib)</span> : "(opsional)"}
            </span>
            <textarea className="input mt-1" rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
          </label>
          <div className="flex gap-2">
            <button type="button" className={CONFIG[selected].className} onClick={confirm} disabled={pending}>
              {pending ? "Memproses…" : `Konfirmasi ${CONFIG[selected].label}`}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setSelected(null)} disabled={pending}>
              Batal
            </button>
          </div>
        </div>
      )}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </div>
  );
}
