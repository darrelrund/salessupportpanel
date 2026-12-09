"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  removeRegistrationAttachmentAction,
  saveRegistrationAction,
  uploadRegistrationAttachmentAction,
} from "@/app/(app)/customer-registrations/actions";
import { LegalDocUploader, emptySlot, type SlotState } from "@/components/legal-doc-uploader";
import { pdfPreview, prepareForUpload, readDocumentText } from "@/lib/ocr/browser";
import {
  ATTACHMENT_FORMATS_LABEL,
  ATTACHMENT_MAX_BYTES,
  ATTACHMENT_MAX_LABEL,
  ATTACHMENT_MIME_TYPES,
  isPdf,
} from "@/modules/customer-registration/attachment-rules";
import type { AttachmentMeta } from "@/modules/customer-registration/attachments";
import {
  LEGAL_DOC_KINDS,
  LEGAL_DOC_LABELS,
  ocrChanges,
  parseLegalDocText,
  type LegalDocKind,
  type OcrFields,
} from "@/modules/customer-registration/ocr";
import { registrationGaps } from "@/modules/customer-registration/rules";
import type { RegistrationInput } from "@/modules/customer-registration/schema";
import { TOP_LABELS, TOP_OPTIONS, type TopOption } from "@/modules/quotation/top";

const EMPTY: RegistrationInput = {
  companyName: "",
  npwp: "",
  nib: "",
  pkp: false,
  address: "",
  city: "",
  picName: "",
  picPhone: "",
  picEmail: "",
  requestedTop: "CBD",
  documents: { nib: false, npwp: false, sppkp: false },
  notes: "",
  ocrFields: [],
  ocrSources: [],
  ocrVerified: false,
};

const FIELD_LABELS: Record<keyof OcrFields, string> = {
  companyName: "Nama perusahaan",
  npwp: "NPWP",
  nib: "NIB",
  address: "Alamat",
  city: "Kota",
  pkp: "Status PKP",
};

const DOC_KEY: Record<LegalDocKind, keyof RegistrationInput["documents"]> = { NIB: "nib", NPWP: "npwp", SPPKP: "sppkp" };

function revokePending(p: { url: string; previewUrl: string | null }) {
  URL.revokeObjectURL(p.url);
  if (p.previewUrl && p.previewUrl !== p.url) URL.revokeObjectURL(p.previewUrl);
}

const show = (k: keyof OcrFields, v: unknown) => (k === "pkp" ? (v ? "PKP" : "Non-PKP") : String(v ?? "") || "—");

function OcrPill() {
  return (
    <span className="pill pill-warn ml-1.5 align-middle text-[11px]" title="Diisi dari hasil OCR. Cocokkan dengan dokumen aslinya.">
      OCR · cek ulang
    </span>
  );
}

export function RegistrationForm({
  documentId,
  initial,
  attachments = [],
  rfqId,
}: {
  documentId?: string;
  initial?: RegistrationInput;
  attachments?: AttachmentMeta[];
  /** RFQ customer baru asal pendaftaran ini; ditautkan saat draf pertama disimpan. */
  rfqId?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState<RegistrationInput>(initial ?? EMPTY);
  const [slots, setSlots] = useState<Record<LegalDocKind, SlotState>>(() =>
    Object.fromEntries(LEGAL_DOC_KINDS.map((k) => [k, emptySlot(attachments.find((a) => a.kind === k) ?? null)])) as Record<
      LegalDocKind,
      SlotState
    >,
  );
  /** Saran OCR yang belum diterapkan / diabaikan, per jenis dokumen. */
  const [dismissed, setDismissed] = useState<Set<LegalDocKind>>(new Set());
  /** Id draf yang sudah tersimpan, supaya simpan ulang setelah unggahan gagal tidak membuat draf baru. */
  const savedId = useRef<string | null>(documentId ?? null);

  /** Field hasil OCR (f.ocrFields) hilang tandanya saat SSS mengubahnya sendiri. */
  const set = <K extends keyof RegistrationInput>(k: K, v: RegistrationInput[K]) =>
    setF((p) => {
      const ocrFields = p.ocrFields.filter((x) => x !== k);
      return ocrFields.length === p.ocrFields.length
        ? { ...p, [k]: v }
        : { ...p, [k]: v, ocrFields, ...(ocrFields.length === 0 && { ocrSources: [], ocrVerified: false }) };
    });
  const isOcr = (k: string) => (f.ocrFields as string[]).includes(k);
  const setSlot = (k: LegalDocKind, patch: Partial<SlotState>) => setSlots((s) => ({ ...s, [k]: { ...s[k], ...patch } }));
  const gaps = registrationGaps(f);

  // Lepas object URL pratinjau saat komponen ditutup.
  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  useEffect(() => () => Object.values(slotsRef.current).forEach((s) => s.pending && revokePending(s.pending)), []);

  async function runOcr(kind: LegalDocKind, image: Blob) {
    setDismissed((d) => new Set([...d].filter((x) => x !== kind)));
    setSlot(kind, { ocr: { state: "running", progress: 0 } });
    try {
      const { text, source } = await readDocumentText(image, (p) => setSlot(kind, { ocr: { state: "running", progress: p } }));
      setSlot(kind, { ocr: { state: "done", result: parseLegalDocText(text, kind), source } });
    } catch (e) {
      console.error(e);
      const message = isPdf(image.type)
        ? "PDF tidak bisa dibaca (mungkin terkunci password atau rusak). Isi data secara manual."
        : "OCR gagal membaca gambar. Isi data secara manual.";
      setSlot(kind, { ocr: { state: "error", message } });
    }
  }

  async function onFile(kind: LegalDocKind, file: File) {
    setError(null);
    if (!(ATTACHMENT_MIME_TYPES as readonly string[]).includes(file.type)) {
      return setSlot(kind, { ocr: { state: "error", message: `Format belum didukung. Pakai ${ATTACHMENT_FORMATS_LABEL}.` } });
    }
    const pdf = isPdf(file.type);
    let prepared: { blob: Blob; name: string };
    try {
      prepared = pdf ? { blob: file, name: file.name } : await prepareForUpload(file);
    } catch {
      return setSlot(kind, { ocr: { state: "error", message: "Gambar tidak bisa dibuka." } });
    }
    if (prepared.blob.size > ATTACHMENT_MAX_BYTES) {
      return setSlot(kind, { ocr: { state: "error", message: `Ukuran file melebihi ${ATTACHMENT_MAX_LABEL}.` } });
    }
    const url = URL.createObjectURL(prepared.blob);
    // Pratinjau halaman 1 PDF. Gagal (mis. PDF terkunci) tidak menghalangi lampiran; tampil sebagai ikon PDF.
    const previewUrl = pdf ? await pdfPreview(file).then((b) => URL.createObjectURL(b), () => null) : url;
    const old = slots[kind].pending;
    if (old) revokePending(old);
    setSlot(kind, { pending: { ...prepared, url, previewUrl } });
    // Lampiran = dokumen sudah diterima. SSS tetap bisa mengubah centangnya.
    setF((p) => ({ ...p, documents: { ...p.documents, [DOC_KEY[kind]]: true } }));
    void runOcr(kind, file);
  }

  function onRemove(kind: LegalDocKind) {
    const s = slots[kind];
    if (s.pending) {
      revokePending(s.pending);
      setSlot(kind, { pending: null, ocr: { state: "idle" } });
    } else if (s.existing) {
      setSlot(kind, { removeExisting: true, ocr: { state: "idle" } });
    }
  }

  async function onReadAgain(kind: LegalDocKind) {
    const s = slots[kind];
    if (s.pending) return runOcr(kind, s.pending.blob);
    if (!s.existing) return;
    try {
      const res = await fetch(`/api/attachments/${s.existing.id}`);
      if (!res.ok) throw new Error(String(res.status));
      await runOcr(kind, await res.blob());
    } catch {
      setSlot(kind, { ocr: { state: "error", message: "Lampiran tidak bisa diambil untuk OCR." } });
    }
  }

  function applyOcr(kind: LegalDocKind, fields: OcrFields) {
    const keys = ocrChanges(f, fields);
    if (keys.length > 0) {
      // Isian baru dari OCR harus dicocokkan ulang dengan dokumen asli.
      setF((p) => ({
        ...p,
        ...Object.fromEntries(keys.map((k) => [k, fields[k]])),
        ocrFields: [...new Set([...p.ocrFields, ...keys])],
        ocrSources: [...new Set([...p.ocrSources, kind])],
        ocrVerified: false,
      }));
    }
    setDismissed((d) => new Set([...d, kind]));
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (Object.values(slots).some((s) => s.ocr.state === "running")) {
      return setError("Tunggu OCR selesai sebelum menyimpan.");
    }
    startTransition(async () => {
      const res = await saveRegistrationAction(savedId.current, f, savedId.current ? null : rfqId);
      if (!res.ok) return setError(res.error);
      const id = res.id!;
      savedId.current = id;

      for (const kind of LEGAL_DOC_KINDS) {
        const s = slots[kind];
        if (s.pending) {
          const fd = new FormData();
          fd.set("kind", kind);
          fd.set("file", s.pending.blob, s.pending.name);
          const up = await uploadRegistrationAttachmentAction(id, fd);
          if (!up.ok) return setError(`Draf tersimpan, tetapi lampiran ${LEGAL_DOC_LABELS[kind]} gagal diunggah: ${up.error}`);
          revokePending(s.pending);
          setSlot(kind, { pending: null, existing: up.attachment ?? null, removeExisting: false });
        } else if (s.existing && s.removeExisting) {
          const rm = await removeRegistrationAttachmentAction(s.existing.id);
          if (!rm.ok) return setError(`Draf tersimpan, tetapi lampiran ${LEGAL_DOC_LABELS[kind]} gagal dihapus: ${rm.error}`);
          setSlot(kind, { existing: null, removeExisting: false });
        }
      }
      router.push(`/customer-registrations/${id}`);
      router.refresh();
    });
  }

  const text = (id: keyof RegistrationInput, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`rg-${id}`} className="field-label">
        {label}
        {isOcr(id) && <OcrPill />}
      </label>
      <input id={`rg-${id}`} className="input" value={String(f[id] ?? "")} onChange={(e) => set(id, e.target.value as never)} {...props} />
    </div>
  );

  const suggestions = LEGAL_DOC_KINDS.flatMap((kind) => {
    const o = slots[kind].ocr;
    if (o.state !== "done" || dismissed.has(kind)) return [];
    return [{ kind, fields: o.result.fields, changes: ocrChanges(f, o.result.fields) }];
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <section className="card flex flex-col gap-3">
        <div>
          <h2 className="section-title">Dokumen legal</h2>
          <p className="mt-0.5 text-[13px] text-mute">
            Lampirkan gambar (JPG/PNG) atau PDF dokumen dari customer. Teksnya dibaca otomatis di browser Anda untuk membantu
            mengisi form; file tidak dikirim ke layanan luar. Hasil OCR hanya saran: cocokkan dengan dokumen aslinya.
          </p>
        </div>
        <LegalDocUploader slots={slots} pkp={f.pkp} disabled={pending} onFile={onFile} onRemove={onRemove} onReadAgain={onReadAgain} />

        {suggestions.map(({ kind, fields, changes }) => (
          <div key={kind} className="rounded-lg border border-line bg-soft p-3" role="region" aria-label={`Saran OCR ${LEGAL_DOC_LABELS[kind]}`}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[13.5px] font-semibold">
                Hasil OCR {LEGAL_DOC_LABELS[kind]} <span className="font-normal text-mute">· draf, cek ulang</span>
              </h3>
              <div className="flex gap-2">
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setDismissed((d) => new Set([...d, kind]))}>
                  Abaikan
                </button>
                {changes.length > 0 && (
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => applyOcr(kind, fields)}>
                    Isi {changes.length} field ke form
                  </button>
                )}
              </div>
            </div>
            {Object.keys(fields).length === 0 ? (
              <p className="text-[13px] text-mute">Tidak ada data yang terbaca. Pastikan gambar tajam, terang, dan tegak, atau isi secara manual.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-[13px]">
                  <thead>
                    <tr className="text-left text-xs text-mute">
                      <th className="py-1 pr-3 font-medium">Field</th>
                      <th className="py-1 pr-3 font-medium">Terbaca</th>
                      <th className="py-1 font-medium">Di form sekarang</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(Object.keys(fields) as (keyof OcrFields)[]).map((k) => {
                      const differs = changes.includes(k);
                      return (
                        <tr key={k} className="border-t border-line align-top">
                          <td className="py-1.5 pr-3 text-mute">{FIELD_LABELS[k]}</td>
                          <td className={`py-1.5 pr-3 ${differs ? "font-semibold" : ""}`}>{show(k, fields[k])}</td>
                          <td className="py-1.5 text-mute">{differs ? show(k, f[k]) : "sama"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
      </section>

      <section className="card grid gap-4 md:grid-cols-2">
        <h2 className="section-title md:col-span-2">Perusahaan</h2>
        <div className="md:col-span-2">{text("companyName", "Nama perusahaan", { required: true })}</div>
        {text("npwp", "NPWP", { placeholder: "00.000.000.0-000.000" })}
        {text("nib", "NIB")}
        <div className="md:col-span-2">{text("address", "Alamat", { required: true })}</div>
        {text("city", "Kota", { required: true })}
        <label className="flex min-h-8 items-center gap-2 self-end text-[13.5px]">
          <input type="checkbox" className="h-4 w-4 accent-[var(--acc)]" checked={f.pkp} onChange={(e) => set("pkp", e.target.checked)} />
          Pengusaha Kena Pajak (PKP)
          {isOcr("pkp") && <OcrPill />}
        </label>
      </section>

      <section className="card grid gap-4 md:grid-cols-3">
        <h2 className="section-title md:col-span-3">PIC customer</h2>
        {text("picName", "Nama", { required: true })}
        {text("picPhone", "Telepon", { required: true, inputMode: "tel" })}
        {text("picEmail", "Email (opsional)", { type: "email" })}
      </section>

      <section className="card grid gap-4 md:grid-cols-2">
        <fieldset>
          <legend className="field-label">Dokumen legal yang sudah diterima</legend>
          <div className="flex flex-col gap-1.5">
            {(["nib", "npwp", "sppkp"] as const).map((d) => (
              <label key={d} className="flex min-h-8 items-center gap-2 text-[13.5px]">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[var(--acc)]"
                  checked={f.documents[d]}
                  onChange={(e) => set("documents", { ...f.documents, [d]: e.target.checked })}
                />
                {d.toUpperCase()}
                {d === "sppkp" && <span className="text-xs text-mute">(wajib bila PKP)</span>}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-mute">Tercentang otomatis saat filenya dilampirkan.</p>
        </fieldset>
        <div>
          <label htmlFor="rg-top" className="field-label">TOP yang diminta customer</label>
          <select id="rg-top" className="input" value={f.requestedTop} onChange={(e) => set("requestedTop", e.target.value as TopOption)}>
            {TOP_OPTIONS.map((t) => (
              <option key={t} value={t}>{TOP_LABELS[t]}</option>
            ))}
          </select>
          {f.requestedTop !== "CBD" && (
            <p className="mt-1 text-xs text-warn">TOP kredit butuh Pengajuan Credit Limit oleh Sales setelah customer terdaftar.</p>
          )}
        </div>
        <div className="md:col-span-2">
          <label htmlFor="rg-notes" className="field-label">Catatan (opsional)</label>
          <textarea id="rg-notes" className="input" rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} maxLength={2000} />
        </div>
      </section>

      {f.ocrFields.length > 0 && (
        <label className="callout callout-warn flex items-start gap-2.5">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--acc)]"
            checked={f.ocrVerified}
            onChange={(e) => setF((p) => ({ ...p, ocrVerified: e.target.checked }))}
          />
          <span>
            <strong>Isian sudah dicocokkan dengan dokumen asli.</strong> {f.ocrFields.length} isian diambil dari OCR (
            {f.ocrSources.map((k) => LEGAL_DOC_LABELS[k]).join(", ")}) dan akan bertanda &ldquo;OCR&rdquo; untuk approver. Wajib
            dicentang sebelum diajukan.
          </span>
        </label>
      )}

      {gaps.length > 0 && (
        <div className="callout callout-warn">
          <strong>Belum bisa diajukan:</strong> {gaps.join("; ")}. Draf tetap bisa disimpan.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {error && <p role="alert" className="mr-auto text-[13px] text-bad">{error}</p>}
        <button type="button" className="btn" onClick={() => router.back()} disabled={pending}>Batal</button>
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Menyimpan…" : "Simpan draf"}</button>
      </div>
      <p className="text-xs text-mute">Jalur approval: Leader SS » Finance. Setelah disetujui, Leader SS menyimpan data customer di Odoo.</p>
    </form>
  );
}
