import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDocumentForViewer } from "@/lib/documents/queries";
import { parseFormData, str } from "@/lib/forms";
import { formatRupiah } from "@/lib/format";
import { getOdooAdapter } from "@/lib/odoo";
import { AuditTimeline } from "@/components/audit-timeline";
import { DocumentHeaderActions } from "@/components/document-header-actions";
import { DocumentWorkflow } from "@/components/document-workflow";
import { FormFlags, FormView } from "@/components/form-view";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { currentLimitFor } from "@/modules/credit-limit/service";
import { formByCode } from "@/modules/forms/definitions";

export const metadata: Metadata = { title: "Detail formulir" };

export default async function FormDetailPage({ params }: { params: Promise<{ code: string; id: string }> }) {
  const { code, id } = await params;
  const def = formByCode(code);
  if (!def) notFound();
  const user = await requireUser();
  const doc = await getDocumentForViewer(user, id, def.type);
  if (!doc) notFound();
  const data = parseFormData(doc.data);
  const flags = def.flags?.(data, { submittedAt: doc.submittedAt, now: new Date() }) ?? [];

  // Info customer dari Odoo (hanya tampil; untuk Finance di Permintaan Stock Min Max dan konteks approver lain).
  const customerId = str(data.fields.customerId);
  const customer = customerId ? await getOdooAdapter().getCustomer(customerId) : null;
  const limit = customer ? await currentLimitFor(customer.id, customer.creditLimit) : null;

  return (
    <>
      <PageHeader
        back={{ href: `/forms/${code}`, label: def.title }}
        eyebrow={<span className="font-mono">{doc.number ?? "Draf · nomor diberikan saat diajukan"}</span>}
        title={def.titleOf(data)}
        actions={<DocumentHeaderActions doc={doc} user={user} editHref={`/forms/${code}/${doc.id}/edit`} />}
      >
        <span className="flex flex-wrap items-center gap-2">
          <StatusBadge status={doc.status} waitingFor={doc.currentRole} type={doc.type} sentAt={doc.sentAt} archivedAt={doc.archivedAt} />
          <span>{def.formNumber} · dibuat oleh {doc.createdBy.name}</span>
        </span>
      </PageHeader>

      <DocumentWorkflow doc={doc} user={user} previewChain={def.chain(data)} />
      <FormFlags flags={flags} />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <FormView def={def} data={data} />
        <aside className="flex flex-col gap-4">
          {customer && (
            <div className="card">
              <h2 className="section-title mb-2">Customer</h2>
              <Link href={`/customers/${customer.id}`} className="font-semibold hover:text-acc hover:underline">{customer.name}</Link>
              <p className="text-[13.5px] text-mute">{customer.city}</p>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-[13px]">
                <div>
                  <dt className="text-mute">Credit limit</dt>
                  <dd className="font-semibold tabular-nums">{limit && limit.limit > 0 ? formatRupiah(limit.limit) : "CBD / belum ada"}</dd>
                </div>
                <div>
                  <dt className="text-mute">Piutang berjalan</dt>
                  <dd className="font-semibold tabular-nums">{formatRupiah(customer.outstanding)}</dd>
                </div>
              </dl>
              <p className="mt-2 text-xs text-mute">Dari Odoo saat dibuka. Hanya informasi.</p>
            </div>
          )}
          <div className="card">
            <h2 className="section-title mb-4">Jejak audit</h2>
            <AuditTimeline entries={doc.auditLogs} />
          </div>
        </aside>
      </div>
    </>
  );
}
