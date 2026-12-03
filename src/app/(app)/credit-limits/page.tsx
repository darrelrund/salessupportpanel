import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listDocuments } from "@/lib/documents/queries";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { DetailLink } from "@/components/detail-link";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { parseCreditLimitData } from "@/modules/credit-limit/service";
import { TOP_LABELS } from "@/modules/quotation/top";

export const metadata: Metadata = { title: "Credit Limit" };

export default async function CreditLimitListPage() {
  const user = await requireUser();
  const docs = await listDocuments(user, "CREDIT_LIMIT");
  return (
    <>
      <PageHeader
        eyebrow="Customer"
        title="Pengajuan Credit Limit"
        actions={user.role === "SALES" && <Link href="/credit-limits/new" className="btn btn-primary">+ Ajukan credit limit</Link>}
      >
        F-P-BIS-06-02. Sales mengajukan; Leader Bisnis » Leader SS » Finance menyetujui.
      </PageHeader>
      {docs.length === 0 ? (
        <div className="card py-10 text-center text-mute">Belum ada pengajuan credit limit.</div>
      ) : (
        <div className="table-card">
          <table className="tbl min-w-[980px]">
            <thead>
              <tr>
                <th>Nomor</th>
                <th>Customer</th>
                <th className="num">Limit saat diajukan</th>
                <th className="num">Diajukan</th>
                <th>TOP</th>
                <th>Pengaju</th>
                <th>Status</th>
                <th>Diperbarui</th>
                <th><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {docs.map((d) => {
                const data = parseCreditLimitData(d.data);
                return (
                  <tr key={d.id}>
                    <td className="font-mono text-xs font-semibold whitespace-nowrap">{d.number ?? "Draf"}</td>
                    <td className="font-medium">{data.customer.name}</td>
                    <td className="num">{formatRupiah(data.currentLimit)}</td>
                    <td className="num font-semibold">{formatRupiah(data.requestedLimit)}</td>
                    <td className="whitespace-nowrap">{TOP_LABELS[data.requestedTop]}</td>
                    <td className="whitespace-nowrap">{d.createdBy.name}</td>
                    <td><StatusBadge status={d.status} waitingFor={d.currentRole} type={d.type} sentAt={d.sentAt} archivedAt={d.archivedAt} /></td>
                    <td className="text-[13px] whitespace-nowrap text-mute">{formatDateTime(d.updatedAt)}</td>
                    <td className="text-right"><DetailLink href={`/credit-limits/${d.id}`} label={d.number ?? "draf"} /></td>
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
