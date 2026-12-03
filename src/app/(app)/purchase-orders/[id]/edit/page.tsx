import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isEditableBy } from "@/lib/approval/engine";
import { getDocumentForViewer } from "@/lib/documents/queries";
import { todayIsoJakarta } from "@/lib/format";
import { getOdooAdapter } from "@/lib/odoo";
import { PageHeader } from "@/components/page-header";
import { PurchaseOrderForm } from "@/components/purchase-order-form";
import { getCustomerCreditOptions } from "@/modules/credit-limit/queries";
import { listApprovedQuotationsForPo, parsePurchaseOrderData } from "@/modules/purchase-order/service";

export default async function EditPurchaseOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const doc = await getDocumentForViewer(user, id, "PURCHASE_ORDER");
  if (!doc) notFound();
  if (!isEditableBy(doc, user)) redirect(`/purchase-orders/${id}`);
  const data = parsePurchaseOrderData(doc.data);
  const [customers, products, quotations] = await Promise.all([
    getCustomerCreditOptions(),
    getOdooAdapter().getProducts(),
    listApprovedQuotationsForPo(),
  ]);
  return (
    <>
      <PageHeader back={{ href: `/purchase-orders/${id}`, label: "Detail PO" }} eyebrow={<span className="font-mono">{doc.number ?? "Draf"}</span>} title="Ubah PO" />
      <PurchaseOrderForm customers={customers} products={products} quotations={quotations} today={todayIsoJakarta()} documentId={doc.id} initial={data} />
    </>
  );
}
