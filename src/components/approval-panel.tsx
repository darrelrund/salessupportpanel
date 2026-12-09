"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { approvalAction } from "@/app/(app)/documents/actions";
import { isEmpty } from "@/lib/forms";
import { formByCode } from "@/modules/forms/definitions";
import { FormInput } from "./form-input";

type Action = "APPROVE" | "REJECT" | "RETURN";

const CONFIG: Record<Action, { label: string; className: string; noteRequired: boolean }> = {
  APPROVE: { label: "Setujui", className: "btn-primary", noteRequired: false },
  RETURN: { label: "Kembalikan", className: "btn-warning", noteRequired: true },
  REJECT: { label: "Tolak", className: "btn-danger", noteRequired: true },
};

export function ApprovalPanel({
  documentId,
  stepLabel,
  signForRole,
  formCode,
  sectionKey,
  sectionDefaults,
}: {
  documentId: string;
  stepLabel: string;
  /** Diisi bila pengguna menindak sebagai pengganti (sign-for) peran ini. */
  signForRole?: string;
  /** Formulir online: bagian yang diisi peran langkah ini (wajib lengkap untuk Setujui, dicek ulang di server). */
  formCode?: string;
  sectionKey?: string;
  sectionDefaults?: Record<string, string>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const section = formCode && sectionKey ? formByCode(formCode)?.sections.find((s) => s.key === sectionKey) : undefined;
  const [values, setValues] = useState<Record<string, string>>(sectionDefaults ?? {});
  const req = (f: NonNullable<typeof section>["fields"][number]) =>
    typeof f.required === "function" ? f.required({ fields: values }) : !!f.required;

  function act(action: Action) {
    setError(null);
    // Cek di UI hanya untuk kenyamanan; catatan wajib juga divalidasi di server.
    if (CONFIG[action].noteRequired && !note.trim()) {
      setError("Catatan wajib diisi untuk Kembalikan atau Tolak.");
      document.getElementById("approval-note")?.focus();
      return;
    }
    if (section && action === "APPROVE") {
      const missing = section.fields.filter((f) => req(f) && isEmpty(values[f.key]));
      if (missing.length) {
        setError(`Lengkapi ${section.title} sebelum menyetujui: ${missing.map((f) => f.label).join(", ")}.`);
        document.getElementById(`sec-${missing[0]!.key}`)?.focus();
        return;
      }
    }
    startTransition(async () => {
      const res = await approvalAction({ documentId, action, note, ...(section ? { section: values } : {}) });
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
        <h2 className="text-[15px] font-semibold">{signForRole ? `Sign-for ${signForRole}` : "Keputusan Anda"}</h2>
        <span className="text-[12.5px] text-mute">{stepLabel}</span>
      </div>
      {signForRole && (
        <p className="mt-2 rounded-md bg-warn-soft px-3 py-2 text-[13px] text-warn">
          Anda menindak atas nama {signForRole} (Quotation rutin, {signForRole} sedang di site). Keputusan tercatat sebagai
          sign-for di riwayat approval dan jejak audit.
        </p>
      )}
      {section && (
        <fieldset className="mt-3 rounded-md border border-line p-3">
          <legend className="px-1 text-[13px] font-semibold">{section.title}</legend>
          {section.hint && <p className="mb-2 text-xs text-mute">{section.hint}</p>}
          <div className="grid gap-3 md:grid-cols-3">
            {section.fields.map((f) => (
              <div key={f.key} className={f.type === "textarea" || f.span === 3 ? "md:col-span-3" : f.span === 2 ? "md:col-span-2" : ""}>
                <label htmlFor={`sec-${f.key}`} className="field-label">
                  {f.label}
                  {req(f) && <span className="text-bad"> *</span>}
                </label>
                <FormInput field={f} id={`sec-${f.key}`} value={values[f.key] ?? ""} onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))} required={req(f)} />
                {f.hint && <p className="mt-1 text-xs text-mute">{f.hint}</p>}
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-mute">Wajib lengkap untuk Setujui. Tidak dibutuhkan untuk Kembalikan / Tolak.</p>
        </fieldset>
      )}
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
