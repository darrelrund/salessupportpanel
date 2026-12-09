import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isEditableBy } from "@/lib/approval/engine";
import { PageHeader } from "@/components/page-header";
import { QuotationForm } from "@/components/quotation-form";
import { getQuotationForViewer, getQuotationFormOptions } from "@/modules/quotation/queries";
import { parseQuotationData } from "@/modules/quotation/service";

export default async function EditQuotationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const doc = await getQuotationForViewer(user, id);
  if (!doc) notFound();
  if (!isEditableBy(doc, user)) redirect(`/quotations/${id}`);

  const data = parseQuotationData(doc.data);
  const options = await getQuotationFormOptions();
  return (
    <>
      <PageHeader back={{ href: `/quotations/${doc.id}`, label: "Detail Quotation" }} eyebrow={<span className="font-mono">{doc.number ?? "Draf"}</span>} title="Ubah Quotation">
        {doc.status === "RETURNED" ? "Perbaiki sesuai catatan, simpan, lalu ajukan ulang." : "Perubahan disimpan sebagai draf."}
      </PageHeader>
      <QuotationForm
        options={options}
        documentId={doc.id}
        initial={{
          customerId: data.customerId,
          items: data.items,
          top: data.top,
          validityDays: data.validityDays,
          specialTypes: data.specialTypes,
          notes: data.notes,
          pic: data.pic,
          delivery: data.delivery,
          deliveryTime: data.deliveryTime,
          additionalTerms: data.additionalTerms,
        }}
      />
    </>
  );
}
