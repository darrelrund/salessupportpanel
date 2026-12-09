import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { FormRenderer } from "@/components/form-renderer";
import { PageHeader } from "@/components/page-header";
import { formByCode } from "@/modules/forms/definitions";
import { getFormOptions } from "@/modules/forms/queries";

export const metadata: Metadata = { title: "Buat formulir" };

export default async function NewFormPage({ params }: { params: Promise<{ code: string }> }) {
  const def = formByCode((await params).code);
  if (!def) notFound();
  const user = await requireUser();
  if (!def.creatorRoles.includes(user.role)) redirect(`/forms/${def.code}`);
  return (
    <>
      <PageHeader back={{ href: `/forms/${def.code}`, label: def.title }} eyebrow={<span className="font-mono">{def.formNumber}</span>} title={`Buat ${def.title}`}>
        Isi lalu simpan sebagai draf, kemudian ajukan. Jalur: {def.chainLabel}.
      </PageHeader>
      <FormRenderer code={def.code} options={await getFormOptions()} />
    </>
  );
}
