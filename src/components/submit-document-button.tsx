"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { submitDocumentAction } from "@/app/(app)/documents/actions";

/** Ajukan / ajukan ulang dokumen apa pun. Validasi dan jalur approval dihitung di server. */
export function SubmitDocumentButton({ documentId, resubmit }: { documentId: string; resubmit: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        className="btn btn-primary"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const res = await submitDocumentAction(documentId);
            if (!res.ok) setError(res.error);
            else router.refresh();
          })
        }
      >
        {pending ? "Mengajukan…" : resubmit ? "Ajukan ulang" : "Ajukan approval"}
      </button>
      {error && <p role="alert" className="mt-2 max-w-xs text-right text-[13px] text-bad">{error}</p>}
    </div>
  );
}
