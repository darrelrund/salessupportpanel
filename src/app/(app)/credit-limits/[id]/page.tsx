import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDocumentForViewer } from "@/lib/documents/queries";
import { formatRupiah } from "@/lib/format";
import { AuditTimeline } from "@/components/audit-timeline";
import { DocumentHeaderActions } from "@/components/document-header-actions";
import { DocumentWorkflow } from "@/components/document-workflow";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { CREDIT_LIMIT_CHAIN } from "@/modules/credit-limit/rules";
import { parseCreditLimitData } from "@/modules/credit-limit/service";
import { TOP_LABELS } from "@/modules/quotation/top";

export const metadata: Metadata = { title: "Detail credit limit" };

function Fact({ label, children, sub }: { label: string; children: React.ReactNode; sub?: string }) {
  return (
    <div>
      <div className="text-[12.5px] text-mute">{label}</div>
      <div className="font-semibold tabular-nums">{children}</div>
      {sub && <div className="text-xs text-mute">{sub}</div>}
    </div>
  );
}

export default async function CreditLimitDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const doc = await getDocumentForViewer(user, id, "CREDIT_LIMIT");
  if (!doc) notFound();
  const data = parseCreditLimitData(doc.data);
  const increase = data.requestedLimit - data.currentLimit;
  const usage = data.requestedLimit > 0 ? data.outstanding / data.requestedLimit : 0;

  return (
    <>
      <PageHeader
        back={{ href: "/credit-limits", label: "Credit Limit" }}
        eyebrow={<span className="font-mono">{doc.number ?? "Draf · nomor diberikan saat diajukan"}</span>}
        title={data.customer.name}
        actions={<DocumentHeaderActions doc={doc} user={user} editHref={`/credit-limits/${doc.id}/edit`} />}
      >
        <span className="flex flex-wrap items-center gap-2">
          <StatusBadge status={doc.status} waitingFor={doc.currentRole} type={doc.type} sentAt={doc.sentAt} archivedAt={doc.archivedAt} />
          <span>Diajukan oleh {doc.createdBy.name}</span>
          {data.sourcePurchaseOrderId && (
            <span>
              · dipicu{" "}
              <Link href={`/purchase-orders/${data.sourcePurchaseOrderId}`} className="font-mono text-acc hover:underline">
                {data.sourcePurchaseOrderNumber ?? "PO"}
              </Link>
            </span>
          )}
        </span>
      </PageHeader>

      <DocumentWorkflow doc={doc} user={user} previewChain={[...CREDIT_LIMIT_CHAIN]} />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="card grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Fact label="Limit sekarang">{data.currentLimit > 0 ? formatRupiah(data.currentLimit) : "Belum ada"}</Fact>
            <Fact label="Limit diajukan" sub={increase > 0 ? `naik ${formatRupiah(increase)}` : "tidak naik"}>
              {formatRupiah(data.requestedLimit)}
            </Fact>
            <Fact label="TOP diajukan">{TOP_LABELS[data.requestedTop]}</Fact>
            <Fact label="Piutang berjalan" sub={`${Math.round(usage * 100)}% dari limit diajukan`}>
              {formatRupiah(data.outstanding)}
            </Fact>
          </div>
          <div className="card grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Fact label="Repeat order (sepanjang waktu)">{data.repeatOrderCount}</Fact>
            <Fact label="Order 12 bulan terakhir">{data.orderCount12m}×</Fact>
            <Fact label="Nilai order 12 bulan">{formatRupiah(data.orderValue12m)}</Fact>
          </div>
          <div className="card">
            <h2 className="section-title mb-1.5">Alasan pengajuan</h2>
            <p className="whitespace-pre-line">{data.reason}</p>
          </div>
          <p className="text-xs text-mute">Angka limit, piutang, dan riwayat order adalah snapshot dari Odoo saat disimpan/diajukan.</p>
        </div>
        <aside className="flex flex-col gap-4">
          <div className="card">
            <h2 className="section-title mb-2">Customer</h2>
            <Link href={`/customers/${data.customerId}`} className="font-semibold hover:text-acc hover:underline">{data.customer.name}</Link>
            <p className="text-[13.5px] text-mute">{data.customer.city}</p>
          </div>
          <div className="card">
            <h2 className="section-title mb-4">Jejak audit</h2>
            <AuditTimeline entries={doc.auditLogs} />
          </div>
        </aside>
      </div>
    </>
  );
}
