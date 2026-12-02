import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isEditableBy } from "@/lib/approval/engine";
import { QuotationForm } from "@/components/quotation-form";
import { getQuotationForViewer, getQuotationFormOptions } from "@/modules/quotation/queries";
import { parseQuotationData } from "@/modules/quotation/service";
import { defaultValidUntil } from "@/modules/quotation/defaults";

export default async function EditQuotationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const doc = await getQuotationForViewer(user, id);
  if (!doc) notFound();
  if (!isEditableBy(doc, user)) redirect(`/quotations/${id}`);

  const data = parseQuotationData(doc.data);
  const options = await getQuotationFormOptions();
  return (
    <section>
      <h1 className="mb-4 text-2xl font-semibold">Ubah SPH {doc.number ?? "(draft)"}</h1>
      <QuotationForm
        options={options}
        documentId={doc.id}
        defaultValidUntil={defaultValidUntil()}
        initial={{
          customerId: data.customerId,
          items: data.items,
          top: data.top,
          validUntil: data.validUntil,
          notes: data.notes,
        }}
      />
    </section>
  );
}
