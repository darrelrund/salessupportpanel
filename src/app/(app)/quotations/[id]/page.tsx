import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isEditableBy } from "@/lib/approval/engine";
import { prisma } from "@/lib/db";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/roles";
import { AuditTimeline } from "@/components/audit-timeline";
import { DocumentWorkflow } from "@/components/document-workflow";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { SubmitDocumentButton } from "@/components/submit-document-button";
import { customerQuotationHistory } from "@/modules/quotation/history";
import { getQuotationForViewer, listQuotationsForCustomer } from "@/modules/quotation/queries";
import { chainFor, parseQuotationData } from "@/modules/quotation/service";
import { quotationGaps } from "@/modules/quotation/rules";
import { CREDIT_WARN_PCT } from "@/modules/credit-limit/rules";
import { TOP_LABELS } from "@/modules/quotation/top";
import { DELIVERY_LABELS } from "@/modules/shipping/schema";

export const metadata: Metadata = { title: "Detail Quotation" };

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[12.5px] text-mute">{label}</div>
      <div className="font-semibold">{children}</div>
    </div>
  );
}

export default async function QuotationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const doc = await getQuotationForViewer(user, id);
  if (!doc) notFound();

  const data = parseQuotationData(doc.data);
  const [customerDocs, rfq] = await Promise.all([
    listQuotationsForCustomer(user, data.customerId),
    prisma.quotationRequest.findUnique({ where: { quotationId: doc.id }, select: { id: true, number: true } }),
  ]);
  const history = customerQuotationHistory(
    customerDocs.map((d) => {
      const dd = parseQuotationData(d.data);
      return { id: d.id, number: d.number, status: d.status, submittedAt: d.submittedAt, total: dd.total, discounts: dd.items.map((i) => i.discount) };
    }),
    doc.id,
  );
  const chain = doc.chain.length > 0 && doc.status !== "DRAFT" && doc.status !== "RETURNED" ? doc.chain : chainFor(data);
  const editable = isEditableBy(doc, user);
  const special = data.specialReasons.length > 0;
  const thisMaxDiscount = Math.max(0, ...data.items.map((i) => i.discount));
  const gaps = editable ? quotationGaps(data) : [];
  const d = data.delivery;

  return (
    <>
      <PageHeader
        back={{ href: "/quotations", label: "Quotation" }}
        eyebrow={<span className="font-mono">{doc.number ?? "Draf · nomor diberikan saat diajukan"}</span>}
        title={data.customer.name}
        actions={
          <>
            <Link href={`/quotations/${doc.id}/letter`} className="btn">Quotation Letter</Link>
            {editable ? (
              <>
                <Link href={`/quotations/${doc.id}/edit`} className="btn">Ubah</Link>
                <SubmitDocumentButton documentId={doc.id} resubmit={doc.status === "RETURNED"} />
              </>
            ) : (
              doc.status === "APPROVED" &&
              user.role === "SSS" && <Link href={`/purchase-orders/new?quotation=${doc.id}`} className="btn">Catat PO customer</Link>
            )}
          </>
        }
      >
        <span className="flex flex-wrap items-center gap-2">
          <StatusBadge status={doc.status} waitingFor={doc.currentRole} type={doc.type} sentAt={doc.sentAt} archivedAt={doc.archivedAt} />
          <span className={`pill pill-plain ${special ? "pill-special" : ""}`}>{special ? "Quotation khusus" : "Quotation rutin"}</span>
          <span>Dibuat oleh {doc.createdBy.name}</span>
          {rfq && (
            <span>
              · dari <Link href={`/rfq/${rfq.id}`} className="font-mono text-acc hover:underline">{rfq.number}</Link>
            </span>
          )}
        </span>
      </PageHeader>

      <DocumentWorkflow doc={doc} user={user} previewChain={chain} />

      {gaps.length > 0 && (
        <div className="callout callout-warn">
          <strong>Belum bisa diajukan.</strong> Lengkapi dulu: {gaps.join(", ")}.{" "}
          <Link href={`/quotations/${doc.id}/edit`} className="font-semibold underline">Ubah Quotation</Link>
        </div>
      )}
      {data.credit.warn && (
        <div className="callout callout-warn">
          <strong>Credit limit di atas {CREDIT_WARN_PCT}%:</strong> piutang {formatRupiah(data.credit.outstanding)} + nilai Quotation ={" "}
          {formatRupiah(data.credit.exposure)}
          {data.credit.pct !== null ? ` (${data.credit.pct.toLocaleString("id-ID")}% dari limit ${formatRupiah(data.credit.limit)})` : " (customer belum punya limit)"}.
          Hanya peringatan; keputusan di approver.
        </div>
      )}
      {data.topException && (
        <div className="callout callout-warn">
          <strong>TOP di luar standar:</strong> {TOP_LABELS[data.top]} untuk customer dengan {data.repeatOrderCount}{" "}
          repeat order (standar CBD sampai 3 repeat order). Keputusan ada di Leader Bisnis.
        </div>
      )}
      {special && (
        <div className="callout callout-special">
          <strong>Quotation khusus:</strong> {data.specialReasons.join(", ")}. Butuh approval berjenjang sampai {ROLE_LABELS[chain[chain.length - 1]!]}.
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="card grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Fact label="Nilai (sebelum PPN)">{formatRupiah(data.total)}</Fact>
            <Fact label="Term of payment">{TOP_LABELS[data.top]}</Fact>
            <Fact label="Validity">{data.validityDays} hari</Fact>
            <Fact label="Delivery time">{data.deliveryTime || <span className="font-normal text-mute">—</span>}</Fact>
            <Fact label="Repeat order">{data.repeatOrderCount}</Fact>
            <Fact label="Credit limit terpakai">
              {!data.credit.applicable ? (
                <span className="font-normal text-mute">CBD, tidak memakai limit</span>
              ) : data.credit.pct === null ? (
                <span className="text-warn">Belum ada limit</span>
              ) : (
                <span className={data.credit.warn ? "text-warn" : ""}>{data.credit.pct.toLocaleString("id-ID")}%</span>
              )}
            </Fact>
          </div>

          <div className="table-card">
            <table className="tbl min-w-[760px]">
              <thead>
                <tr>
                  <th>Produk</th>
                  <th>Kemasan</th>
                  <th className="num">Qty</th>
                  <th className="num">PL / liter</th>
                  <th className="num">Initial price</th>
                  <th className="num">Diskon</th>
                  <th className="num">Final price</th>
                  <th className="num">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {data.lines.map((l, i) => (
                  <tr key={i}>
                    <td>
                      <div className="font-medium">{l.variant}</div>
                      <div className="text-xs text-mute">
                        {l.family} · <span className="font-mono">{l.code}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap">{l.uom}</td>
                    <td className="num">{l.qty.toLocaleString("id-ID")}</td>
                    <td className="num text-mute">{formatRupiah(l.pricePerLiter)}</td>
                    <td className="num">{formatRupiah(l.unitPrice)}</td>
                    <td className="num">{l.discount > 0 ? `${l.discount}%` : "—"}</td>
                    <td className="num">{formatRupiah(l.netPrice)}</td>
                    <td className="num font-semibold">{formatRupiah(l.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={7} className="text-right font-semibold">Total</td>
                  <td className="num text-[15px] font-bold">{formatRupiah(data.total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {d && (
            <div className="card">
              <h2 className="section-title mb-2">Pengiriman</h2>
              <p className="font-semibold">
                {DELIVERY_LABELS[d.terms]}
                {d.terms === "FRANCO" && d.city && <span className="font-normal text-mute"> · tujuan {d.city}</span>}
              </p>
              <dl className="mt-3 grid gap-x-6 gap-y-2 text-[13.5px] sm:grid-cols-2">
                {(d.terms === "FRANCO"
                  ? [
                      ["Perusahaan recipient", d.recipientCompany],
                      ["PIC recipient", d.recipientPic],
                      ["Telepon", d.recipientPhone],
                      ["Alamat", [d.address, d.city, d.province, d.postalCode].filter(Boolean).join(", ")],
                      ["Catatan pengiriman", d.notes],
                    ]
                  : [
                      ["Titik serah", d.handoverPoint],
                      ["Perusahaan recipient (pengambil)", d.recipientCompany],
                      ["PIC recipient", d.recipientPic],
                      ["Telepon", d.recipientPhone],
                      ["Catatan", d.notes],
                    ]
                ).map(([k = "", v]) => (
                  <div key={k} className={k === "Alamat" || k.startsWith("Catatan") ? "sm:col-span-2" : ""}>
                    <dt className="text-[12.5px] text-mute">{k}</dt>
                    <dd className="whitespace-pre-line">{v || <span className="text-mute">—</span>}</dd>
                  </div>
                ))}
              </dl>
              {data.shipping ? (
                <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <Fact label="Rute">
                    {data.shipping.origin} → {data.shipping.destinationCity}
                  </Fact>
                  <Fact label="Armada">
                    {data.shipping.vehicle} · {data.shipping.carrier}
                  </Fact>
                  <Fact label="Berat · trip">
                    {data.shipping.weightKg.toLocaleString("id-ID")} kg · {data.shipping.trips} trip
                  </Fact>
                  <Fact label="Estimasi ongkir">
                    {formatRupiah(data.shipping.cost)}{" "}
                    <span className="text-[12.5px] font-normal text-mute">({formatRupiah(Math.round(data.shipping.perKg))}/kg)</span>
                  </Fact>
                </div>
              ) : (
                d.terms === "FRANCO" && <p className="mt-3 text-[13px] text-mute">Belum memilih tarif acuan ongkir.</p>
              )}
              {data.shipping && (
                <p className="mt-3 text-xs text-mute">
                  Estimasi dari <Link href={`/shipping-costs/${data.shipping.rateId}`} className="text-acc hover:underline">tarif acuan</Link>; tidak
                  termasuk dalam total Quotation.
                </p>
              )}
            </div>
          )}

          {(data.notes || data.additionalTerms) && (
            <div className="card grid gap-4 sm:grid-cols-2">
              <div>
                <h2 className="section-title mb-1.5">Catatan untuk customer</h2>
                <p className="whitespace-pre-line">{data.notes || <span className="text-mute">—</span>}</p>
              </div>
              <div>
                <h2 className="section-title mb-1.5">Additional term</h2>
                <p className="whitespace-pre-line">{data.additionalTerms || <span className="text-mute">—</span>}</p>
              </div>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          <div className="card">
            <h2 className="section-title mb-2">Customer</h2>
            <Link href={`/customers/${data.customerId}`} className="font-semibold hover:text-acc hover:underline">{data.customer.name}</Link>
            <p className="text-[13.5px] text-mute">{data.customer.address}, {data.customer.city}</p>
            {data.customer.npwp && <p className="mt-1 text-[13px] text-mute">NPWP {data.customer.npwp}</p>}
            <dl className="mt-3 border-t border-line pt-3 text-[13px]">
              <dt className="text-mute">Email PIC</dt>
              <dd className="break-all">{data.pic.email || "—"}</dd>
              {data.pic.cc.length > 0 && (
                <>
                  <dt className="mt-1.5 text-mute">Cc</dt>
                  <dd className="break-all">{data.pic.cc.join(", ")}</dd>
                </>
              )}
            </dl>
            {data.specialTypes.length > 0 && (
              <p className="mt-3 text-[13px]"><span className="text-mute">Jenis khusus:</span> {data.specialTypes.join(", ")}</p>
            )}
          </div>

          <div className="card">
            <h2 className="section-title mb-1">Riwayat diskon customer</h2>
            <p className="mb-3 text-xs text-mute">Bahan pertimbangan approver. Data, bukan rekomendasi.</p>
            <dl className="grid grid-cols-2 gap-3 text-[13px]">
              <div>
                <dt className="text-mute">Diskon tertinggi disetujui</dt>
                <dd className="text-[15px] font-semibold">{history.highestApprovedDiscount === null ? "—" : `${history.highestApprovedDiscount}%`}</dd>
              </div>
              <div>
                <dt className="text-mute">Diskon Quotation ini</dt>
                <dd className={`text-[15px] font-semibold ${history.highestApprovedDiscount !== null && thisMaxDiscount > history.highestApprovedDiscount ? "text-warn" : ""}`}>
                  {thisMaxDiscount}%
                </dd>
              </div>
              <div>
                <dt className="text-mute">Rata-rata disetujui</dt>
                <dd className="font-semibold">{history.averageApprovedDiscount === null ? "—" : `${history.averageApprovedDiscount}%`}</dd>
              </div>
              <div>
                <dt className="text-mute">Disetujui / ditolak</dt>
                <dd className="font-semibold">{history.approvedCount} / {history.rejectedCount}</dd>
              </div>
            </dl>
            {history.rows.length > 0 ? (
              <ul className="mt-3 divide-y divide-line border-t border-line text-[13px]">
                {history.rows.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0">
                      <Link href={`/quotations/${r.id}`} className="font-mono text-xs text-acc hover:underline">{r.number ?? "Draf"}</Link>
                      <span className="block text-xs text-mute">
                        {r.submittedAt ? formatDateTime(r.submittedAt) : "—"} · diskon {r.maxDiscount}%
                      </span>
                    </span>
                    <StatusBadge status={r.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 border-t border-line pt-3 text-[13px] text-mute">Belum ada Quotation lain untuk customer ini.</p>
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
