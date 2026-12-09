import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page-header";
import { QuotationForm } from "@/components/quotation-form";
import { getQuotationFormOptions } from "@/modules/quotation/queries";
import { canQuoteRfq, quotationInputFromRfq } from "@/modules/rfq/rules";
import { parseRfqData } from "@/modules/rfq/service";

export const metadata: Metadata = { title: "Buat Quotation" };

export default async function NewQuotationPage({
  searchParams,
}: {
  searchParams: Promise<{ customer?: string; rfq?: string }>;
}) {
  const user = await requireUser();
  if (user.role !== "SSS") redirect("/quotations");
  const [options, { customer: customerParam, rfq: rfqParam }] = await Promise.all([getQuotationFormOptions(), searchParams]);

  const rfq = rfqParam ? await prisma.quotationRequest.findUnique({ where: { id: rfqParam } }) : null;
  if (rfqParam && (!rfq || !canQuoteRfq(rfq, user))) redirect(rfq ? `/rfq/${rfq.id}` : "/rfq");
  const fromCustomer = options.customers.find((c) => c.id === customerParam);

  const back = rfq
    ? { href: `/rfq/${rfq.id}`, label: rfq.number }
    : fromCustomer
      ? { href: `/customers/${fromCustomer.id}`, label: fromCustomer.name }
      : { href: "/quotations", label: "Quotation" };

  return (
    <>
      <PageHeader back={back} eyebrow="Sales" title="Quotation baru">
        {rfq
          ? `Diisi dari ${rfq.number}. Harga target Sales diterjemahkan menjadi diskon dari harga awal per kemasan; periksa sebelum disimpan.`
          : "Isi lalu simpan sebagai draf. Nomor Quotation diberikan saat diajukan."}
      </PageHeader>
      <QuotationForm
        options={options}
        defaultCustomerId={fromCustomer?.id}
        initial={rfq ? quotationInputFromRfq(parseRfqData(rfq.data)) : undefined}
        rfqId={rfq?.id}
      />
    </>
  );
}
