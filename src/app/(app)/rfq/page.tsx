import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { evaluateSla, SLA_RULES, describeSla } from "@/lib/sla";
import { DetailLink } from "@/components/detail-link";
import { PageHeader } from "@/components/page-header";
import { SlaPill } from "@/components/sla-pill";
import { listRfqs } from "@/modules/rfq/queries";
import { RFQ_STATUS_LABELS, RFQ_STATUS_STYLES } from "@/modules/rfq/rules";
import { parseRfqData } from "@/modules/rfq/service";

export const metadata: Metadata = { title: "Permintaan Penawaran (RFQ)" };

export default async function RfqListPage() {
  const user = await requireUser();
  const rfqs = await listRfqs(user);
  const now = new Date();

  return (
    <>
      <PageHeader
        eyebrow="Sales"
        title="Permintaan Penawaran (RFQ)"
        actions={user.role === "SALES" && <Link href="/rfq/new" className="btn btn-primary">+ RFQ baru</Link>}
      >
        Sales mengirim kebutuhan customer; SSS menerima (SLA {describeSla(SLA_RULES.rfqAccept)}) lalu membuat Quotation.
      </PageHeader>

      {rfqs.length === 0 ? (
        <div className="card py-10 text-center text-mute">Belum ada RFQ.</div>
      ) : (
        <div className="table-card">
          <table className="tbl min-w-[1080px]">
            <thead>
              <tr>
                <th>Nomor</th>
                <th>Customer</th>
                <th>Diminta oleh</th>
                <th>Status</th>
                <th>SLA terima</th>
                <th>Ditangani</th>
                <th>Quotation</th>
                <th>Balasan</th>
                <th>Dibuat</th>
                <th><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {rfqs.map((r) => {
                const data = parseRfqData(r.data);
                const unread = r.requestedById === user.id ? r.replies.filter((x) => !x.readAt).length : 0;
                return (
                  <tr key={r.id}>
                    <td className="font-mono text-xs font-semibold whitespace-nowrap">{r.number}</td>
                    <td>
                      <div className="font-medium">{data.customer.name}</div>
                      <div className="flex items-center gap-1.5 text-xs text-mute">
                        {data.lines.length} produk
                        {!r.customerId && <span className="pill pill-special">Customer baru</span>}
                      </div>
                    </td>
                    <td className="whitespace-nowrap">{r.requestedBy.name}</td>
                    <td><span className={`pill ${RFQ_STATUS_STYLES[r.status]}`}>{RFQ_STATUS_LABELS[r.status]}</span></td>
                    <td>{r.status === "NEW" ? <SlaPill sla={evaluateSla(SLA_RULES.rfqAccept, r.createdAt, now)} /> : <span className="text-[13px] text-mute">—</span>}</td>
                    <td className="whitespace-nowrap">{r.assignedTo?.name ?? <span className="text-mute">—</span>}</td>
                    <td className="whitespace-nowrap">
                      {r.quotation ? (
                        <Link href={`/quotations/${r.quotation.id}`} className="font-mono text-xs text-acc hover:underline">{r.quotation.number ?? "Draf"}</Link>
                      ) : (
                        <span className="text-mute">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      {r.replies.length === 0 ? (
                        <span className="text-mute">—</span>
                      ) : (
                        <Link
                          href={`/rfq/${r.id}#balas`}
                          title={`${r.replies.length} balasan${unread ? `, ${unread} belum dibaca` : ""}`}
                          className="inline-flex items-center gap-1.5 text-[13px] text-acc tabular-nums hover:underline"
                        >
                          {r.replies.length}
                          {unread > 0 && <span className="pill pill-acc">baru</span>}
                        </Link>
                      )}
                    </td>
                    <td className="text-[13px] whitespace-nowrap text-mute">{formatDateTime(r.createdAt)}</td>
                    <td className="text-right"><DetailLink href={`/rfq/${r.id}`} label={r.number} /></td>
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
