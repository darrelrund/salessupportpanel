import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { canAct, isEditableBy, stepLabel } from "@/lib/approval/engine";
import { ACTION_LABELS, formatDateTime, formatRupiah, STATUS_LABELS } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/roles";
import { StatusBadge } from "@/components/status-badge";
import { ApprovalPanel } from "@/components/approval-panel";
import { SubmitQuotationButton } from "@/components/submit-quotation-button";
import { getQuotationForViewer } from "@/modules/quotation/queries";
import { chainFor, parseQuotationData } from "@/modules/quotation/service";
import { TOP_LABELS } from "@/modules/quotation/top";

export default async function QuotationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const doc = await getQuotationForViewer(user, id);
  if (!doc) notFound();

  const data = parseQuotationData(doc.data);
  // Dokumen yang sedang/sudah diproses memakai jalur yang tersimpan; draft menampilkan pratinjau jalur.
  const chain = doc.chain.length > 0 && doc.status !== "DRAFT" && doc.status !== "RETURNED" ? doc.chain : chainFor(data);
  const editable = isEditableBy(doc, user);
  const lastReturn = doc.status === "RETURNED" ? doc.approvals.findLast((a) => a.action === "RETURN") : undefined;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-sm text-slate-500">{doc.number ?? "Draft (nomor diberikan saat diajukan)"}</p>
          <h1 className="text-2xl font-semibold">{doc.title}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Diajukan oleh {doc.createdBy.name} · <StatusBadge status={doc.status} />
          </p>
        </div>
        {editable && (
          <div className="flex items-start gap-2">
            <Link href={`/quotations/${doc.id}/edit`} className="btn-secondary">Ubah</Link>
            <SubmitQuotationButton documentId={doc.id} resubmit={doc.status === "RETURNED"} />
          </div>
        )}
      </div>

      {lastReturn && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
          <strong>Dikembalikan oleh {lastReturn.actedBy.name}:</strong> {lastReturn.note}
        </div>
      )}

      {(data.topException || data.specialReasons.length > 0) && (
        <div className="space-y-2">
          {data.topException && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <strong>TOP di luar standar:</strong> {TOP_LABELS[data.top]} untuk customer dengan {data.repeatOrderCount}{" "}
              repeat order (standar: CBD sampai 3 repeat order). Keputusan ada di Leader Bisnis.
            </p>
          )}
          {data.specialReasons.length > 0 && (
            <p className="rounded-md border border-violet-300 bg-violet-50 p-3 text-sm text-violet-900">
              <strong>SPH khusus:</strong> {data.specialReasons.join(", ")}.
            </p>
          )}
        </div>
      )}

      {canAct(doc, user) && <ApprovalPanel documentId={doc.id} stepLabel={stepLabel(doc.chain[doc.currentStep]!)} />}

      <div className="grid gap-4 md:grid-cols-3">
        <div className="card md:col-span-2">
          <h2 className="mb-2 font-medium">Customer</h2>
          <p className="font-medium">{data.customer.name}</p>
          <p className="text-sm text-slate-600">{data.customer.address}, {data.customer.city}</p>
          {data.customer.npwp && <p className="text-sm text-slate-600">NPWP {data.customer.npwp}</p>}
        </div>
        <div className="card space-y-1 text-sm">
          <p><span className="text-slate-500">TOP:</span> {TOP_LABELS[data.top]}</p>
          <p><span className="text-slate-500">Repeat order:</span> {data.repeatOrderCount}</p>
          <p><span className="text-slate-500">Masa berlaku:</span> {data.validityDays} hari</p>
          {data.specialTypes.length > 0 && (
            <p><span className="text-slate-500">Jenis khusus:</span> {data.specialTypes.join(", ")}</p>
          )}
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="pb-2">Kode</th>
              <th className="pb-2">Produk</th>
              <th className="pb-2 text-right">Qty</th>
              <th className="pb-2">Satuan</th>
              <th className="pb-2 text-right">Harga</th>
              <th className="pb-2 text-right">Diskon</th>
              <th className="pb-2 text-right">Harga net</th>
              <th className="pb-2 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {data.lines.map((l, i) => (
              <tr key={i} className="border-t border-slate-100">
                <td className="py-2 font-mono text-xs">{l.code}</td>
                <td className="py-2">{l.name}</td>
                <td className="py-2 text-right">{l.qty}</td>
                <td className="py-2">{l.uom}</td>
                <td className="py-2 text-right">{formatRupiah(l.unitPrice)}</td>
                <td className="py-2 text-right">{l.discount}%</td>
                <td className="py-2 text-right">{formatRupiah(l.netPrice ?? l.unitPrice)}</td>
                <td className="py-2 text-right">{formatRupiah(l.subtotal)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-slate-200 font-semibold">
              <td colSpan={7} className="pt-2 text-right">Total</td>
              <td className="pt-2 text-right">{formatRupiah(data.total)}</td>
            </tr>
          </tfoot>
        </table>
        {data.notes && <p className="mt-3 text-sm text-slate-600">Catatan: {data.notes}</p>}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card">
          <h2 className="mb-3 font-medium">Alur approval</h2>
          <ol className="space-y-2 text-sm">
            <li className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${doc.status === "DRAFT" || doc.status === "RETURNED" ? "bg-blue-600" : "bg-emerald-600"}`} />
              Diajukan oleh {doc.createdBy.name} <span className="text-slate-500">(SSS)</span>
            </li>
            {chain.map((role, i) => {
              const state =
                doc.status === "APPROVED" || (doc.status === "IN_REVIEW" && i < doc.currentStep)
                  ? "done"
                  : doc.status === "IN_REVIEW" && i === doc.currentStep
                    ? "active"
                    : "pending";
              return (
                <li key={i} className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      state === "done" ? "bg-emerald-600" : state === "active" ? "bg-blue-600" : "bg-slate-300"
                    }`}
                  />
                  {stepLabel(role)} <span className="text-slate-500">({ROLE_LABELS[role]})</span>
                  {state === "active" && <span className="text-xs text-blue-700">menunggu</span>}
                </li>
              );
            })}
          </ol>
          {doc.approvals.length > 0 && (
            <>
              <h3 className="mt-4 mb-2 text-sm font-medium">Riwayat</h3>
              <ul className="space-y-2 text-sm">
                {doc.approvals.map((a) => (
                  <li key={a.id} className="border-l-2 border-slate-200 pl-3">
                    <strong>{ACTION_LABELS[a.action]}</strong> oleh {a.actedBy.name} ·{" "}
                    <span className="text-slate-500">{formatDateTime(a.createdAt)}</span>
                    {a.note && <p className="text-slate-600">“{a.note}”</p>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="card">
          <h2 className="mb-3 font-medium">Audit log</h2>
          <ul className="space-y-2 text-sm">
            {doc.auditLogs.map((log) => (
              <li key={log.id} className="flex flex-wrap gap-x-2">
                <span className="text-slate-500">{formatDateTime(log.createdAt)}</span>
                <span className="font-medium">{ACTION_LABELS[log.action] ?? log.action}</span>
                <span>oleh {log.actor?.name ?? "sistem"}</span>
                {log.fromStatus !== log.toStatus && log.toStatus && (
                  <span className="text-slate-500">
                    ({log.fromStatus ? `${STATUS_LABELS[log.fromStatus as keyof typeof STATUS_LABELS]} → ` : ""}
                    {STATUS_LABELS[log.toStatus as keyof typeof STATUS_LABELS]})
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
