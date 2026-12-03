import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isEditableBy } from "@/lib/approval/engine";
import { getDocumentForViewer } from "@/lib/documents/queries";
import { PageHeader } from "@/components/page-header";
import { RegistrationForm } from "@/components/registration-form";
import { listRegistrationAttachments } from "@/modules/customer-registration/attachments";
import { parseRegistrationData } from "@/modules/customer-registration/service";

export default async function EditRegistrationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const doc = await getDocumentForViewer(user, id, "CUSTOMER_REGISTRATION");
  if (!doc) notFound();
  if (!isEditableBy(doc, user)) redirect(`/customer-registrations/${id}`);
  return (
    <>
      <PageHeader back={{ href: `/customer-registrations/${id}`, label: "Detail pendaftaran" }} eyebrow={<span className="font-mono">{doc.number ?? "Draf"}</span>} title="Ubah pendaftaran customer" />
      <RegistrationForm documentId={doc.id} initial={parseRegistrationData(doc.data)} attachments={await listRegistrationAttachments(doc.id)} />
    </>
  );
}
