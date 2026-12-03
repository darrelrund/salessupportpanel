import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isEditableBy } from "@/lib/approval/engine";
import { getDocumentForViewer } from "@/lib/documents/queries";
import { CreditLimitForm } from "@/components/credit-limit-form";
import { PageHeader } from "@/components/page-header";
import { getCustomerCreditOptions } from "@/modules/credit-limit/queries";
import { parseCreditLimitData } from "@/modules/credit-limit/service";

export default async function EditCreditLimitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const doc = await getDocumentForViewer(user, id, "CREDIT_LIMIT");
  if (!doc) notFound();
  if (!isEditableBy(doc, user)) redirect(`/credit-limits/${id}`);
  const data = parseCreditLimitData(doc.data);
  return (
    <>
      <PageHeader back={{ href: `/credit-limits/${id}`, label: "Detail pengajuan" }} eyebrow={<span className="font-mono">{doc.number ?? "Draf"}</span>} title="Ubah pengajuan credit limit" />
      <CreditLimitForm customers={await getCustomerCreditOptions()} documentId={doc.id} initial={data} />
    </>
  );
}
