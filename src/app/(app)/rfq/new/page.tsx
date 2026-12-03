import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { RfqForm } from "@/components/rfq-form";
import { getQuotationFormOptions } from "@/modules/quotation/queries";

export const metadata: Metadata = { title: "RFQ baru" };

export default async function NewRfqPage({ searchParams }: { searchParams: Promise<{ customer?: string }> }) {
  const user = await requireUser();
  if (user.role !== "SALES") redirect("/rfq");
  const [options, { customer }] = await Promise.all([getQuotationFormOptions(), searchParams]);
  return (
    <>
      <PageHeader back={{ href: "/rfq", label: "Permintaan Penawaran" }} eyebrow="Sales" title="RFQ baru">
        Kirim kebutuhan customer ke Sales Support. Nomor RFQ diberikan saat dikirim.
      </PageHeader>
      <RfqForm options={options} defaultCustomerId={customer} />
    </>
  );
}
