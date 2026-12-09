import type { Role } from "@prisma/client";
import type { CurrentUser } from "@/lib/auth";
import { canAct, isSignFor, stepLabel } from "@/lib/approval/engine";
import {
  canDoFollowup,
  DOC_TYPES,
  followupConfig,
  followupSla,
  followupStart,
  nextFollowup,
} from "@/lib/documents/registry";
import type { ViewerDocument } from "@/lib/documents/queries";
import { formatDateTime } from "@/lib/format";
import { parseFormData, sectionFor, str } from "@/lib/forms";
import { formByType } from "@/modules/forms/definitions";
import { ROLE_LABELS } from "@/lib/roles";
import { approvalSla, evaluateSla } from "@/lib/sla";
import { ApprovalPanel } from "./approval-panel";
import { ApprovalStepper } from "./approval-stepper";
import { FollowupPanel } from "./followup-panel";
import { SlaPill } from "./sla-pill";

/**
 * Blok alur dokumen untuk semua halaman detail: stepper approval + SLA, catatan kembali/tolak,
 * panel keputusan (bila giliran pengguna), dan langkah manual setelah approval (kirim / arsip).
 */
export function DocumentWorkflow({
  doc,
  user,
  previewChain,
}: {
  doc: ViewerDocument;
  user: CurrentUser;
  /** Pratinjau jalur untuk draft / dokumen yang dikembalikan (dihitung ulang saat diajukan). */
  previewChain?: Role[];
}) {
  const cfg = DOC_TYPES[doc.type];
  const usesStoredChain = doc.chain.length > 0 && doc.status !== "DRAFT" && doc.status !== "RETURNED";
  const chain = usesStoredChain ? doc.chain : (previewChain ?? doc.chain);
  const lastReturn = doc.status === "RETURNED" ? doc.approvals.findLast((a) => a.action === "RETURN") : undefined;
  const lastReject = doc.status === "REJECTED" ? doc.approvals.findLast((a) => a.action === "REJECT") : undefined;
  const reviewSla =
    doc.status === "IN_REVIEW" && doc.currentRole
      ? evaluateSla(approvalSla(doc.currentRole), doc.currentStepSince ?? doc.updatedAt)
      : null;

  const step = nextFollowup(doc);
  const stepCfg = step ? followupConfig(doc.type, step) : null;
  const stepStart = step ? followupStart(doc, step) : null;
  const stepSla = step && stepStart ? evaluateSla(followupSla(step), stepStart) : null;
  const mayDoStep = !!step && canDoFollowup(doc, user, step);
  const stepOwner = stepCfg ? (stepCfg.by === "creator" ? doc.createdBy.name : ROLE_LABELS[stepCfg.by]) : "";

  // Formulir online: bagian yang diisi peran langkah aktif (isi awal: nilai tersimpan atau saran definisi).
  const formDef = formByType(doc.type);
  const stepRole = doc.status === "IN_REVIEW" ? doc.chain[doc.currentStep] : undefined;
  const section = formDef ? sectionFor(formDef, stepRole) : undefined;
  let sectionDefaults: Record<string, string> | undefined;
  if (formDef && section) {
    const data = parseFormData(doc.data);
    const vals = data.sections[section.key]?.values ?? section.defaults?.({ data, submittedAt: doc.submittedAt }) ?? {};
    sectionDefaults = Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, str(v)]));
  }

  const followups = [
    ...(cfg.send ? [{ label: cfg.send.done, at: doc.sentAt, by: doc.sentBy?.name }] : []),
    { label: cfg.archive.done, at: doc.archivedAt, by: doc.archivedBy?.name },
  ];

  return (
    <>
      <div className="card flex flex-col gap-3 !py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="section-title">Alur approval</span>
          <ApprovalStepper status={doc.status} chain={chain} currentStep={doc.currentStep} creatorRole={doc.createdBy.role} />
          {!usesStoredChain && chain.length > 0 && <span className="text-xs text-mute">(pratinjau, ditetapkan saat diajukan)</span>}
          {reviewSla && (
            <span className="ml-auto flex items-center gap-2 text-[12.5px] text-mute">
              SLA {ROLE_LABELS[doc.currentRole!]} {reviewSla.rule} <SlaPill sla={reviewSla} />
            </span>
          )}
        </div>
        {doc.status === "APPROVED" && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3">
            <span className="section-title">Setelah approval</span>
            <ol className="flex flex-wrap items-center gap-1.5">
              {followups.map((f, i) => (
                <li key={f.label} className="flex items-center gap-1.5">
                  {i > 0 && <span aria-hidden="true" className="text-[13px] text-mute/70">»</span>}
                  <span
                    className={`pill ${f.at ? "pill-acc" : step && i === followups.findIndex((x) => !x.at) ? "pill-warn" : "pill-plain"}`}
                    title={f.at ? `${formatDateTime(f.at)} oleh ${f.by ?? "-"}` : "belum"}
                  >
                    {f.label}
                    {f.at ? ` · ${formatDateTime(f.at)}` : ""}
                  </span>
                </li>
              ))}
            </ol>
            {stepSla && (
              <span className="ml-auto flex items-center gap-2 text-[12.5px] text-mute">
                SLA {stepSla.rule} <SlaPill sla={stepSla} />
              </span>
            )}
          </div>
        )}
      </div>

      {lastReturn && (
        <div className="callout callout-bad">
          <strong>Dikembalikan oleh {lastReturn.actedBy.name}:</strong> {lastReturn.note}
        </div>
      )}
      {lastReject && (
        <div className="callout callout-bad">
          <strong>Ditolak oleh {lastReject.actedBy.name}:</strong> {lastReject.note}
        </div>
      )}

      {canAct(doc, user) && (
        <ApprovalPanel
          documentId={doc.id}
          stepLabel={stepLabel(doc.chain[doc.currentStep]!)}
          signForRole={isSignFor(doc, user) ? ROLE_LABELS[doc.chain[doc.currentStep]!] : undefined}
          formCode={formDef && section ? formDef.code : undefined}
          sectionKey={section?.key}
          sectionDefaults={sectionDefaults}
        />
      )}

      {step && stepCfg && mayDoStep && (
        <FollowupPanel
          documentId={doc.id}
          step={step}
          title={stepCfg.todo}
          actionLabel={stepCfg.action}
          withNote={step === "SEND"}
          hint={
            step === "SEND"
              ? "Kirim lewat email seperti biasa (cc sesuai SOP), lalu tandai di sini. Sistem tidak mengirim apa pun sendiri."
              : "Simpan dokumen sesuai SOP (≤ 1 minggu), lalu tandai di sini."
          }
        />
      )}
      {step && stepCfg && !mayDoStep && (
        <p className="text-[13px] text-mute">
          Langkah berikutnya: <strong className="text-ink">{stepCfg.todo}</strong> oleh {stepOwner}.
        </p>
      )}
      {doc.sendNote && (
        <p className="text-[13px] text-mute">
          Catatan pengiriman: <span className="italic">“{doc.sendNote}”</span>
        </p>
      )}
    </>
  );
}
