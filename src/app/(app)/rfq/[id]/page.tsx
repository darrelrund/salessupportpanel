import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { formatDate, formatDateTime, formatRupiah, todayIsoJakarta } from "@/lib/format";
import { addWorkingHours, evaluateSla, SLA_RULES, WORK_HOURS_PER_DAY } from "@/lib/sla";
import { statusPill } from "@/lib/documents/status";
import { AuditTimeline } from "@/components/audit-timeline";
import { PageHeader } from "@/components/page-header";
import { RfqActions } from "@/components/rfq-actions";
import { RfqReplyComposer } from "@/components/rfq-reply-composer";
import { SlaPill } from "@/components/sla-pill";
import { StatusBadge } from "@/components/status-badge";
import { isTopException, TOP_LABELS } from "@/modules/quotation/top";
import { getRfqForViewer } from "@/modules/rfq/queries";
import {
  canAcceptRfq,
  canCancelRfq,
  canQuoteRfq,
  discountForTarget,
  replyPermission,
  RFQ_STATUS_LABELS,
  RFQ_STATUS_STYLES,
} from "@/modules/rfq/rules";
import { REPLY_TEMPLATES, isReplyTemplateKey, templatesFor } from "@/modules/rfq/reply-templates";
import { markRfqRepliesRead, parseRfqData } from "@/modules/rfq/service";
import { DELIVERY_LABELS } from "@/modules/shipping/schema";
import { getOdooAdapter } from "@/lib/odoo";
import { countRepeatOrders } from "@/modules/quotation/top";

export const metadata: Metadata = { title: "Detail RFQ" };

export default async function RfqDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const rfq = await getRfqForViewer(user, id);
  if (!rfq) notFound();
  const data = parseRfqData(rfq.data);
  const repeatOrders = countRepeatOrders(await getOdooAdapter().getOrderHistory(data.customerId));
  const topException = isTopException(data.top, repeatOrders);
  const sla = rfq.status === "NEW" ? evaluateSla(SLA_RULES.rfqAccept, rfq.createdAt) : null;

  // Balasan ke Sales: hak & template dihitung ulang di server saat dikirim.
  const permission = replyPermission(rfq, user);
  const templates = permission ? templatesFor(rfq.status) : [];
  const isRequester = user.id === rfq.requestedById;
  const unreadIds = new Set(isRequester ? rfq.replies.filter((r) => !r.readAt).map((r) => r.id) : []);
  if (unreadIds.size > 0) await markRfqRepliesRead(user, rfq);
  const replyContext = {
    salesName: rfq.requestedBy.name,
    sssName: user.name,
    rfqNumber: rfq.number,
    customerName: data.customer.name,
    lines: data.lines.map((l) => ({ name: l.name, qty: l.qty, uom: l.uom })),
    neededBy: data.neededBy ?? null,
    quotation: rfq.quotation ? { number: rfq.quotation.number, statusLabel: statusPill(rfq.quotation).label } : null,
  };
  const showReplies = templates.length > 0 || rfq.replies.length > 0;

  return (
    <>
      <PageHeader
        back={{ href: "/rfq", label: "Permintaan Penawaran" }}
        eyebrow={<span className="font-mono">{rfq.number}</span>}
        title={data.customer.name}
        actions={
          <RfqActions
            rfqId={rfq.id}
            canAccept={canAcceptRfq(rfq, user)}
            canQuote={canQuoteRfq(rfq, user)}
            canCancel={canCancelRfq(rfq, user)}
          />
        }
      >
        <span className="flex flex-wrap items-center gap-2">
          <span className={`pill ${RFQ_STATUS_STYLES[rfq.status]}`}>{RFQ_STATUS_LABELS[rfq.status]}</span>
          {sla && <SlaPill sla={sla} />}
          <span>Diminta oleh {rfq.requestedBy.name} · {formatDateTime(rfq.createdAt)}</span>
          {rfq.assignedTo && <span>· ditangani {rfq.assignedTo.name}</span>}
        </span>
      </PageHeader>

      {rfq.status === "CANCELLED" && rfq.cancelReason && (
        <div className="callout callout-bad"><strong>Dibatalkan:</strong> {rfq.cancelReason}</div>
      )}
      {rfq.quotation && (
        <div className="card flex flex-wrap items-center justify-between gap-3 !py-3">
          <span>
            Quotation dibuat: <Link href={`/quotations/${rfq.quotation.id}`} className="font-mono font-semibold text-acc hover:underline">{rfq.quotation.number ?? "Draf"}</Link>
          </span>
          <StatusBadge status={rfq.quotation.status} />
        </div>
      )}
      {topException && (
        <div className="callout callout-warn">
          <strong>TOP di luar standar:</strong> {TOP_LABELS[data.top]} diminta untuk customer dengan {repeatOrders} repeat order. Bila
          dipertahankan, Leader Bisnis yang memutuskan di Quotation.
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="card grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div><div className="text-[12.5px] text-mute">TOP diminta</div><div className="font-semibold">{TOP_LABELS[data.top]}</div></div>
            <div>
              <div className="text-[12.5px] text-mute">Pengiriman</div>
              <div className="font-semibold">{data.delivery.terms === "FRANCO" ? `Franco ${data.delivery.city}` : "FOB"}</div>
            </div>
            <div><div className="text-[12.5px] text-mute">Dibutuhkan</div><div className="font-semibold">{data.neededBy ? formatDate(data.neededBy) : "—"}</div></div>
            <div><div className="text-[12.5px] text-mute">Penawaran khusus</div><div className="font-semibold">{data.specialTypes.length ? data.specialTypes.join(", ") : "—"}</div></div>
          </div>

          {showReplies && (
            <section id="balas" className="card scroll-mt-20">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="section-title">Balasan ke Sales</h2>
                <span className="text-[12px] text-mute">Internal · terlihat oleh {rfq.requestedBy.name} dan Sales Support</span>
              </div>
              {rfq.replies.length > 0 && (
                <ol className="mb-4 flex flex-col gap-3">
                  {rfq.replies.map((r) => (
                    <li key={r.id} className={`rounded-lg border p-3 ${unreadIds.has(r.id) ? "border-acc bg-acc-soft/40" : "border-line bg-soft/50"}`}>
                      <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]">
                        <span className="font-semibold">{r.sentBy.name}</span>
                        <span className="pill pill-plain">{isReplyTemplateKey(r.template) ? REPLY_TEMPLATES[r.template].label : r.template}</span>
                        {unreadIds.has(r.id) && <span className="pill pill-acc">Baru</span>}
                        <span className="ml-auto text-mute">
                          {formatDateTime(r.createdAt)}
                          {!isRequester && (r.readAt ? ` · dibaca ${formatDateTime(r.readAt)}` : " · belum dibaca")}
                        </span>
                      </div>
                      <p className="text-[13.5px] whitespace-pre-line">{r.body}</p>
                    </li>
                  ))}
                </ol>
              )}
              {permission && templates.length > 0 ? (
                <RfqReplyComposer
                  rfqId={rfq.id}
                  mode={permission}
                  templates={templates}
                  context={replyContext}
                  defaultTarget={todayIsoJakarta(addWorkingHours(new Date(), WORK_HOURS_PER_DAY))}
                  salesName={rfq.requestedBy.name}
                />
              ) : (
                rfq.replies.length === 0 && <p className="text-[13px] text-mute">Belum ada balasan.</p>
              )}
            </section>
          )}

          <div className="table-card">
            <table className="tbl min-w-[560px]">
              <thead>
                <tr>
                  <th>Produk</th>
                  <th className="num">Qty</th>
                  <th className="num">List price</th>
                  <th className="num">Harga target</th>
                  <th className="num">Diskon</th>
                </tr>
              </thead>
              <tbody>
                {data.lines.map((l) => {
                  const disc = discountForTarget(l.listPrice, l.targetPrice);
                  return (
                    <tr key={l.productId}>
                      <td>
                        <div className="font-medium">{l.name}</div>
                        <div className="font-mono text-xs text-mute">{l.code}</div>
                      </td>
                      <td className="num whitespace-nowrap">
                        {l.qty}
                        <div className="text-xs text-mute">{l.uom}</div>
                      </td>
                      <td className="num">{formatRupiah(l.listPrice)}</td>
                      <td className="num">{l.targetPrice ? formatRupiah(l.targetPrice) : "—"}</td>
                      <td className={`num ${disc > 35 ? "font-semibold text-special" : ""}`}>{disc > 0 ? `${disc}%` : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {data.notes && (
            <div className="card">
              <h2 className="section-title mb-1.5">Catatan dari Sales</h2>
              <p className="whitespace-pre-line">{data.notes}</p>
            </div>
          )}
        </div>
        <aside className="flex flex-col gap-4">
          <div className="card">
            <h2 className="section-title mb-2">Customer</h2>
            <Link href={`/customers/${data.customerId}`} className="font-semibold hover:text-acc hover:underline">{data.customer.name}</Link>
            <p className="text-[13.5px] text-mute">{data.customer.city} · {repeatOrders} repeat order</p>
            <p className="mt-2 text-[13px] text-mute">{DELIVERY_LABELS[data.delivery.terms]}</p>
          </div>
          <div className="card">
            <h2 className="section-title mb-4">Jejak audit</h2>
            <AuditTimeline entries={rfq.auditLogs} />
          </div>
        </aside>
      </div>
    </>
  );
}
