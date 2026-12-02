"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { submitQuotationAction } from "@/app/(app)/quotations/actions";

export function SubmitQuotationButton({ documentId, resubmit }: { documentId: string; resubmit: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <button
        type="button"
        className="btn-primary"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const res = await submitQuotationAction(documentId);
            if (!res.ok) setError(res.error);
            else router.refresh();
          })
        }
      >
        {pending ? "Mengajukan…" : resubmit ? "Ajukan ulang" : "Ajukan untuk approval"}
      </button>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
