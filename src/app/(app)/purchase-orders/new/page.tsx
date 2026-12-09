import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { todayIsoJakarta } from "@/lib/format";
import { getOdooAdapter } from "@/lib/odoo";
import { PageHeader } from "@/components/page-header";
import { PurchaseOrderForm } from "@/components/purchase-order-form";
import { getCustomerCreditOptions } from "@/modules/credit-limit/queries";
import { listApprovedQuotationsForPo } from "@/modules/purchase-order/service";

export const metadata: Metadata = { title: "Catat PO" };

export default async function NewPurchaseOrderPage({ searchParams }: { searchParams: Promise<{ quotation?: string }> }) {
  const user = await requireUser();
  if (user.role !== "SSS") redirect("/purchase-orders");
  const [customers, products, quotations, { quotation }] = await Promise.all([
    getCustomerCreditOptions(),
    getOdooAdapter().getProducts(),
    listApprovedQuotationsForPo(),
    searchParams,
  ]);
  const fromQuotation = quotations.find((q) => q.id === quotation);
  return (
    <>
      <PageHeader back={{ href: "/purchase-orders", label: "Penerimaan PO" }} eyebrow="Sales" title="Catat PO customer">
        Bandingkan PO dengan Quotation yang disetujui, cek credit limit, lalu ajukan approval Sales Order ke Leader SS.
      </PageHeader>
      <PurchaseOrderForm
        customers={customers}
        products={products}
        quotations={quotations}
        today={todayIsoJakarta()}
        initial={
          fromQuotation
            ? {
                customerId: fromQuotation.customerId,
                quotationId: fromQuotation.id,
                customerPoNumber: "",
                poDate: todayIsoJakarta(),
                blanket: false,
                top: fromQuotation.top,
                items: fromQuotation.lines.map((l) => ({ productId: l.productId, packaging: l.packaging, qty: l.qty, unitPrice: l.netPrice })),
                mismatchNote: "",
              }
            : undefined
        }
      />
    </>
  );
}
