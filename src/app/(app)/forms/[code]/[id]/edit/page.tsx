import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isEditableBy } from "@/lib/approval/engine";
import { getDocumentForViewer } from "@/lib/documents/queries";
import { parseFormData } from "@/lib/forms";
import { FormRenderer } from "@/components/form-renderer";
import { PageHeader } from "@/components/page-header";
import { formByCode } from "@/modules/forms/definitions";
import { getFormOptions } from "@/modules/forms/queries";

export default async function EditFormPage({ params }: { params: Promise<{ code: string; id: string }> }) {
  const { code, id } = await params;
  const def = formByCode(code);
  if (!def) notFound();
  const user = await requireUser();
  const doc = await getDocumentForViewer(user, id, def.type);
  if (!doc) notFound();
  if (!isEditableBy(doc, user)) redirect(`/forms/${code}/${id}`);
  const data = parseFormData(doc.data);
  return (
    <>
      <PageHeader back={{ href: `/forms/${code}/${id}`, label: "Detail formulir" }} eyebrow={<span className="font-mono">{doc.number ?? "Draf"}</span>} title={`Ubah ${def.title}`} />
      <FormRenderer code={code} options={await getFormOptions()} documentId={doc.id} initial={{ fields: data.fields, tables: data.tables }} />
    </>
  );
}
