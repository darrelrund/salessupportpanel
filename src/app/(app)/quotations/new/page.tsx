import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { QuotationForm } from "@/components/quotation-form";
import { getQuotationFormOptions } from "@/modules/quotation/queries";
import { defaultValidUntil } from "@/modules/quotation/defaults";

export default async function NewQuotationPage() {
  const user = await requireUser();
  if (user.role !== "SALES") redirect("/quotations");
  const options = await getQuotationFormOptions();
  return (
    <section>
      <h1 className="mb-4 text-2xl font-semibold">Buat SPH</h1>
      <QuotationForm options={options} defaultValidUntil={defaultValidUntil()} />
    </section>
  );
}
