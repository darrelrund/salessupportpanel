import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDocumentForViewer } from "@/lib/documents/queries";
import { AuditTimeline } from "@/components/audit-timeline";
import { DocumentHeaderActions } from "@/components/document-header-actions";
import { DocumentWorkflow } from "@/components/document-workflow";
import { PdfTile } from "@/components/pdf-tile";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { REGISTRATION_CHAIN, registrationGaps } from "@/modules/customer-registration/rules";
import { LEGAL_DOC_LABELS, type OcrFieldKey } from "@/modules/customer-registration/ocr";
import { isPdf } from "@/modules/customer-registration/attachment-rules";
import { listRegistrationAttachments } from "@/modules/customer-registration/attachments";
import { parseRegistrationData } from "@/modules/customer-registration/service";
import { TOP_LABELS } from "@/modules/quotation/top";

export const metadata: Metadata = { title: "Detail pendaftaran customer" };

function Row({ label, ocr = false, children }: { label: string; ocr?: boolean; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[160px_minmax(0,1fr)] gap-3 py-2">
      <dt className="text-[13px] text-mute">{label}</dt>
      <dd className="font-medium">
        {children || <span className="text-mute">—</span>}
        {ocr && (
          <span className="pill pill-warn ml-2 align-middle text-[11px]" title="Diisi dari hasil OCR dokumen legal. Cocokkan dengan lampirannya.">
            OCR
          </span>
        )}
      </dd>
    </div>
  );
}

export default async function RegistrationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const doc = await getDocumentForViewer(user, id, "CUSTOMER_REGISTRATION");
  if (!doc) notFound();
  const data = parseRegistrationData(doc.data);
  const [attachments, rfq] = await Promise.all([
    listRegistrationAttachments(doc.id),
    prisma.quotationRequest.findUnique({ where: { registrationId: doc.id }, select: { id: true, number: true } }),
  ]);
  const gaps = registrationGaps(data);
  const editable = doc.status === "DRAFT" || doc.status === "RETURNED";
  const ocr = (k: OcrFieldKey) => data.ocrFields.includes(k);

  return (
    <>
      <PageHeader
        back={{ href: "/customer-registrations", label: "Pendaftaran Customer" }}
        eyebrow={<span className="font-mono">{doc.number ?? "Draf · nomor diberikan saat diajukan"}</span>}
        title={data.companyName}
        actions={<DocumentHeaderActions doc={doc} user={user} editHref={`/customer-registrations/${doc.id}/edit`} />}
      >
        <span className="flex flex-wrap items-center gap-2">
          <StatusBadge status={doc.status} waitingFor={doc.currentRole} type={doc.type} sentAt={doc.sentAt} archivedAt={doc.archivedAt} />
          <span>Diisi oleh {doc.createdBy.name}</span>
          {rfq && (
            <span>
              · dari <Link href={`/rfq/${rfq.id}`} className="font-mono text-acc hover:underline">{rfq.number}</Link>
            </span>
          )}
        </span>
      </PageHeader>

      <DocumentWorkflow doc={doc} user={user} previewChain={[...REGISTRATION_CHAIN]} />

      {editable && gaps.length > 0 && (
        <div className="callout callout-warn"><strong>Belum bisa diajukan:</strong> {gaps.join("; ")}.</div>
      )}
      {data.ocrFields.length > 0 && (
        <div className="callout callout-warn">
          <strong>{data.ocrFields.length} isian diambil dari OCR</strong> ({data.ocrSources.map((k) => LEGAL_DOC_LABELS[k]).join(", ")}),
          bertanda &ldquo;OCR&rdquo; di bawah.{" "}
          {data.ocrVerified
            ? `${doc.createdBy.name} menyatakan isian sudah dicocokkan dengan dokumen asli. Tetap cek dengan lampirannya.`
            : "Belum dicocokkan dengan dokumen asli."}
        </div>
      )}
      {data.requestedTop !== "CBD" && (
        <div className="callout callout-warn">
          Customer meminta <strong>{TOP_LABELS[data.requestedTop]}</strong>. Customer baru standarnya CBD; TOP kredit butuh Pengajuan
          Credit Limit oleh Sales setelah customer terdaftar di Odoo.
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="card">
            <h2 className="section-title mb-1">Perusahaan</h2>
            <dl className="divide-y divide-line">
              <Row label="Nama" ocr={ocr("companyName")}>{data.companyName}</Row>
              <Row label="Alamat" ocr={ocr("address") || ocr("city")}>{data.address}, {data.city}</Row>
              <Row label="NPWP" ocr={ocr("npwp")}><span className="font-mono">{data.npwp}</span></Row>
              <Row label="NIB" ocr={ocr("nib")}><span className="font-mono">{data.nib}</span></Row>
              <Row label="Status pajak" ocr={ocr("pkp")}>{data.pkp ? "PKP" : "Non-PKP"}</Row>
              <Row label="TOP diminta">{TOP_LABELS[data.requestedTop]}</Row>
            </dl>
          </div>
          <div className="card">
            <h2 className="section-title mb-1">PIC customer</h2>
            <dl className="divide-y divide-line">
              <Row label="Nama">{data.picName}</Row>
              <Row label="Telepon">{data.picPhone}</Row>
              <Row label="Email">{data.picEmail}</Row>
            </dl>
          </div>
          {data.notes && (
            <div className="card">
              <h2 className="section-title mb-1.5">Catatan</h2>
              <p className="whitespace-pre-line">{data.notes}</p>
            </div>
          )}
        </div>
        <aside className="flex flex-col gap-4">
          <div className="card">
            <h2 className="section-title mb-2">Dokumen legal</h2>
            <ul className="flex flex-col gap-3 text-[13.5px]">
              {(["nib", "npwp", "sppkp"] as const).map((d) => {
                const needed = d !== "sppkp" || data.pkp;
                const ok = data.documents[d];
                const file = attachments.find((a) => a.kind === d.toUpperCase());
                return (
                  <li key={d} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <span>{d.toUpperCase()}</span>
                      <span className={`pill ${ok ? "pill-acc" : needed ? "pill-warn" : "pill-plain"}`}>
                        {ok ? "Diterima" : needed ? "Belum" : "Tidak perlu"}
                      </span>
                    </div>
                    {file ? (
                      <a
                        href={`/api/attachments/${file.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="block overflow-hidden rounded-lg border border-line bg-soft hover:border-acc"
                        title={`Buka ${file.filename}`}
                      >
                        {isPdf(file.mimeType) ? (
                          <PdfTile className="h-28" />
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element -- lampiran privat lewat route terotorisasi
                          <img src={`/api/attachments/${file.id}`} alt={`Lampiran ${d.toUpperCase()}`} className="h-28 w-full object-contain" />
                        )}
                        <span className="block truncate border-t border-line px-2 py-1 text-xs text-mute">{file.filename}</span>
                      </a>
                    ) : (
                      ok && <span className="text-xs text-mute">Tanpa lampiran gambar</span>
                    )}
                  </li>
                );
              })}
            </ul>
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
