import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDocumentForViewer } from "@/lib/documents/queries";
import { formatDate, formatRupiah } from "@/lib/format";
import { AuditTimeline } from "@/components/audit-timeline";
import { DocumentHeaderActions } from "@/components/document-header-actions";
import { DocumentWorkflow } from "@/components/document-workflow";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { PURCHASE_ORDER_CHAIN } from "@/modules/purchase-order/rules";
import { parsePurchaseOrderData } from "@/modules/purchase-order/service";
import { TOP_LABELS } from "@/modules/quotation/top";

export const metadata: Metadata = { title: "Detail PO" };

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[12.5px] text-mute">{label}</div>
      <div className="font-semibold">{children}</div>
    </div>
  );
}

export default async function PurchaseOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const doc = await getDocumentForViewer(user, id, "PURCHASE_ORDER");
  if (!doc) notFound();
  const data = parsePurchaseOrderData(doc.data);
  const mismatches = data.issues.filter((i) => i.severity === "mismatch");
  const infos = data.issues.filter((i) => i.severity === "info");
  const c = data.credit;

  return (
    <>
      <PageHeader
        back={{ href: "/purchase-orders", label: "Penerimaan PO" }}
        eyebrow={<span className="font-mono">{doc.number ?? "Draf · nomor diberikan saat diajukan"}</span>}
        title={`PO ${data.customerPoNumber}`}
        actions={<DocumentHeaderActions doc={doc} user={user} editHref={`/purchase-orders/${doc.id}/edit`} />}
      >
        <span className="flex flex-wrap items-center gap-2">
          <StatusBadge status={doc.status} waitingFor={doc.currentRole} type={doc.type} sentAt={doc.sentAt} archivedAt={doc.archivedAt} />
          <span>{data.customer.name}</span>
          <span>· dicatat oleh {doc.createdBy.name}</span>
        </span>
      </PageHeader>

      <DocumentWorkflow doc={doc} user={user} previewChain={[...PURCHASE_ORDER_CHAIN]} />

      {c.over && (
        <div className="callout callout-bad flex flex-wrap items-center justify-between gap-3">
          <span>
            <strong>Lewat credit limit:</strong> piutang + PO ini {formatRupiah(c.exposure)} melebihi limit {formatRupiah(c.limit)} (lebih{" "}
            {formatRupiah(c.exposure - c.limit)}). Leader SS memutuskan; Sales dapat mengajukan kenaikan limit.
          </span>
          {user.role === "SALES" && (
            <Link href={`/credit-limits/new?customer=${data.customerId}&po=${doc.id}`} className="btn btn-sm">Ajukan kenaikan limit</Link>
          )}
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="card grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Fact label="Nilai (sebelum PPN)">{formatRupiah(data.total)}</Fact>
            <Fact label="TOP">{TOP_LABELS[data.top]}</Fact>
            <Fact label="Tanggal PO">{formatDate(data.poDate)}</Fact>
            <Fact label="Kirim diminta">{data.requestedDeliveryDate ? formatDate(data.requestedDeliveryDate) : "—"}{data.blanket ? " · blanket" : ""}</Fact>
          </div>

          <div className="table-card">
            <table className="tbl min-w-[620px]">
              <thead>
                <tr>
                  <th>Produk</th>
                  <th className="num">Qty</th>
                  <th>Satuan</th>
                  <th className="num">Harga</th>
                  <th className="num">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {data.lines.map((l, i) => (
                  <tr key={i}>
                    <td>
                      <div className="font-medium">{l.name}</div>
                      <div className="font-mono text-xs text-mute">{l.code}</div>
                    </td>
                    <td className="num">{l.qty}</td>
                    <td className="text-mute">{l.uom}</td>
                    <td className="num">{formatRupiah(l.unitPrice)}</td>
                    <td className="num font-semibold">{formatRupiah(l.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} className="text-right font-semibold">Total</td>
                  <td className="num text-[15px] font-bold">{formatRupiah(data.total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className={`card ${mismatches.length ? "border-warn/50" : ""}`}>
            <h2 className="section-title mb-2">
              Cek PO vs <Link href={`/quotations/${data.quotation.id}`} className="font-mono text-acc normal-case hover:underline">{data.quotation.number}</Link>
            </h2>
            {data.issues.length === 0 ? (
              <p className="text-[13.5px] text-acc">Sesuai: produk, harga, dan TOP sama dengan Quotation.</p>
            ) : (
              <ul className="flex flex-col gap-1 text-[13.5px]">
                {[...mismatches, ...infos].map((iss, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className={`pill pill-plain ${iss.severity === "mismatch" ? "pill-warn" : ""}`}>{iss.severity === "mismatch" ? "Selisih" : "Info"}</span>
                    {iss.message}
                  </li>
                ))}
              </ul>
            )}
            {data.mismatchNote && (
              <p className="mt-3 border-t border-line pt-3 text-[13.5px]">
                <span className="text-mute">Penjelasan SSS:</span> {data.mismatchNote}
              </p>
            )}
          </div>
        </div>

        <aside className="flex flex-col gap-4">
          <div className="card">
            <h2 className="section-title mb-2">Credit limit</h2>
            {!c.applicable ? (
              <p className="text-[13.5px] text-mute">TOP CBD: tidak memakai credit limit.</p>
            ) : (
              <dl className="flex flex-col gap-2 text-[13.5px]">
                <div className="flex justify-between"><dt className="text-mute">Limit</dt><dd className="font-semibold tabular-nums">{formatRupiah(c.limit)}</dd></div>
                <div className="flex justify-between"><dt className="text-mute">Piutang berjalan</dt><dd className="tabular-nums">{formatRupiah(c.outstanding)}</dd></div>
                <div className="flex justify-between"><dt className="text-mute">PO ini</dt><dd className="tabular-nums">{formatRupiah(c.poTotal)}</dd></div>
                <div className="flex justify-between border-t border-line pt-2"><dt className="text-mute">Total eksposur</dt><dd className={`font-semibold tabular-nums ${c.over ? "text-bad" : ""}`}>{formatRupiah(c.exposure)}</dd></div>
                <p className="text-xs text-mute">
                  Sumber limit: {c.source === "app" ? `pengajuan ${c.sourceNumber ?? ""} yang disetujui di aplikasi` : "Odoo"}. Snapshot saat disimpan/diajukan.
                </p>
              </dl>
            )}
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
