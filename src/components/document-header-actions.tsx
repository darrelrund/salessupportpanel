import Link from "next/link";
import type { CurrentUser } from "@/lib/auth";
import { isEditableBy } from "@/lib/approval/engine";
import { SubmitDocumentButton } from "./submit-document-button";

/** Tombol Ubah + Ajukan untuk pembuat dokumen saat draft / dikembalikan. */
export function DocumentHeaderActions({
  doc,
  user,
  editHref,
}: {
  doc: { id: string; status: "DRAFT" | "IN_REVIEW" | "RETURNED" | "APPROVED" | "REJECTED"; createdById: string };
  user: CurrentUser;
  editHref: string;
}) {
  if (!isEditableBy(doc, user)) return null;
  return (
    <>
      <Link href={editHref} className="btn">Ubah</Link>
      <SubmitDocumentButton documentId={doc.id} resubmit={doc.status === "RETURNED"} />
    </>
  );
}
