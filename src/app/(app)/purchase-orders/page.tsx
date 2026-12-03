import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listDocuments } from "@/lib/documents/queries";
import { formatRupiah } from "@/lib/format";
import { DetailLink } from "@/components/detail-link";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { parsePurchaseOrderData } from "@/modules/purchase-order/service";

export const metadata: Metadata = { title: "Penerimaan PO" };

export default async function PurchaseOrderListPage() {
  const user = await requireUser();
  const docs = await listDocuments(user, "PURCHASE_ORDER");
  return (
    <>
      <PageHeader
        eyebrow="Sales"
        title="Penerimaan PO"
        actions={user.role === "SSS" && <Link href="/purchase-orders/new" className="btn btn-primary">+ Catat PO</Link>}
      >
        P-BIS-04. PO dicek otomatis terhadap Quotation & credit limit; Leader SS menyetujui Sales Order.
      </PageHeader>
      {docs.length === 0 ? (
        <div className="card py-10 text-center text-mute">Belum ada PO yang dicatat.</div>
      ) : (
        <div className="table-card">
          <table className="tbl min-w-[1000px]">
            <thead>
              <tr>
                <th>Nomor</th>
                <th>PO customer</th>
                <th>Customer</th>
                <th>Quotation</th>
                <th className="num">Nilai</th>
                <th>Cek</th>
                <th>Status</th>
                <th><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {docs.map((d) => {
                const data = parsePurchaseOrderData(d.data);
                const mismatches = data.issues.filter((i) => i.severity === "mismatch").length;
                return (
                  <tr key={d.id}>
                    <td className="font-mono text-xs font-semibold whitespace-nowrap">{d.number ?? "Draf"}</td>
                    <td className="whitespace-nowrap">{data.customerPoNumber}</td>
                    <td className="font-medium">{data.customer.name}</td>
                    <td className="whitespace-nowrap">
                      <Link href={`/quotations/${data.quotation.id}`} className="font-mono text-xs text-acc hover:underline">{data.quotation.number}</Link>
                    </td>
                    <td className="num font-semibold">{formatRupiah(data.total)}</td>
                    <td>
                      <div className="flex flex-col items-start gap-1">
                        {mismatches > 0 ? <span className="pill pill-plain pill-warn">{mismatches} selisih</span> : <span className="pill pill-plain pill-acc">Sesuai</span>}
                        {data.credit.over && <span className="pill pill-plain pill-bad">Lewat limit</span>}
                      </div>
                    </td>
                    <td><StatusBadge status={d.status} waitingFor={d.currentRole} type={d.type} sentAt={d.sentAt} archivedAt={d.archivedAt} /></td>
                    <td className="text-right"><DetailLink href={`/purchase-orders/${d.id}`} label={d.number ?? "draf"} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
