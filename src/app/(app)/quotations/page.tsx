import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { DetailLink } from "@/components/detail-link";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { listQuotations } from "@/modules/quotation/queries";
import { parseQuotationData } from "@/modules/quotation/service";
import { TOP_LABELS } from "@/modules/quotation/top";

export const metadata: Metadata = { title: "Quotation" };

export default async function QuotationsPage() {
  const user = await requireUser();
  const docs = await listQuotations(user);

  return (
    <>
      <PageHeader
        eyebrow="Sales"
        title="Quotation"
        actions={user.role === "SSS" && <Link href="/quotations/new" className="btn btn-primary">+ Buat Quotation</Link>}
      >
        {docs.length} dokumen
      </PageHeader>

      {docs.length === 0 ? (
        <div className="card py-10 text-center text-mute">Belum ada Quotation.</div>
      ) : (
        <div className="table-card">
          <table className="tbl min-w-[960px]">
            <thead>
              <tr>
                <th>Nomor</th>
                <th>Customer</th>
                <th>TOP</th>
                <th className="num">Nilai</th>
                <th>Pengaju</th>
                <th>Status</th>
                <th>Diperbarui</th>
                <th><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {docs.map((doc) => {
                const data = parseQuotationData(doc.data);
                return (
                  <tr key={doc.id}>
                    <td className="whitespace-nowrap">
                      <Link href={`/quotations/${doc.id}`} className="font-mono text-xs font-semibold text-acc hover:underline">
                        {doc.number ?? "Draf"}
                      </Link>
                      {data.specialReasons.length > 0 && (
                        <div className="mt-1"><span className="pill pill-plain pill-special">Khusus</span></div>
                      )}
                    </td>
                    <td className="min-w-[150px]">{data.customer.name}</td>
                    <td className="whitespace-nowrap">
                      {TOP_LABELS[data.top]}
                      {data.topException && (
                        <div className="mt-1"><span className="pill pill-plain pill-warn">di luar standar</span></div>
                      )}
                    </td>
                    <td className="num font-semibold">{formatRupiah(data.total)}</td>
                    <td className="whitespace-nowrap">{doc.createdBy.name}</td>
                    <td><StatusBadge status={doc.status} waitingFor={doc.currentRole} /></td>
                    <td className="text-[13px] whitespace-nowrap text-mute">{formatDateTime(doc.updatedAt)}</td>
                    <td className="text-right"><DetailLink href={`/quotations/${doc.id}`} label={doc.number ?? "draf"} /></td>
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
