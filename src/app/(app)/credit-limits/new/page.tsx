import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { CreditLimitForm } from "@/components/credit-limit-form";
import { PageHeader } from "@/components/page-header";
import { getCustomerCreditOptions } from "@/modules/credit-limit/queries";

export const metadata: Metadata = { title: "Ajukan credit limit" };

export default async function NewCreditLimitPage({ searchParams }: { searchParams: Promise<{ customer?: string; po?: string }> }) {
  const user = await requireUser();
  if (user.role !== "SALES") redirect("/credit-limits");
  const [customers, { customer, po }] = await Promise.all([getCustomerCreditOptions(), searchParams]);
  return (
    <>
      <PageHeader
        back={po ? { href: `/purchase-orders/${po}`, label: "Penerimaan PO" } : { href: "/credit-limits", label: "Credit Limit" }}
        eyebrow="Customer"
        title="Pengajuan credit limit"
      >
        {po ? "Diajukan karena PO melewati credit limit." : "Isi lalu simpan sebagai draf, kemudian ajukan."}
      </PageHeader>
      <CreditLimitForm customers={customers} initial={{ customerId: customer, sourcePurchaseOrderId: po }} />
    </>
  );
}
