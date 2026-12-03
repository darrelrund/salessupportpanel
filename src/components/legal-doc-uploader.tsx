"use client";

import { useRef, useState } from "react";
import { PdfTile } from "@/components/pdf-tile";
import type { ReadSource } from "@/lib/ocr/browser";
import {
  ATTACHMENT_MAX_LABEL,
  ATTACHMENT_MIME_TYPES,
  isPdf,
} from "@/modules/customer-registration/attachment-rules";
import type { AttachmentMeta } from "@/modules/customer-registration/attachments";
import { LEGAL_DOC_KINDS, LEGAL_DOC_LABELS, type LegalDocKind, type OcrResult } from "@/modules/customer-registration/ocr";

export type OcrState =
  | { state: "idle" }
  | { state: "running"; progress: number }
  | { state: "done"; result: OcrResult; source: ReadSource }
  | { state: "error"; message: string };

export type SlotState = {
  /** Lampiran yang sudah tersimpan di server. */
  existing: AttachmentMeta | null;
  /**
   * File baru yang belum diunggah (diunggah saat Simpan draf). `url` = object URL file-nya,
   * `previewUrl` = gambar pratinjau (gambar itu sendiri, atau halaman 1 PDF; null bila PDF gagal dirender).
   */
  pending: { blob: Blob; name: string; url: string; previewUrl: string | null } | null;
  /** Lampiran tersimpan akan dihapus saat Simpan draf. */
  removeExisting: boolean;
  ocr: OcrState;
};

export const emptySlot = (existing: AttachmentMeta | null = null): SlotState => ({
  existing,
  pending: null,
  removeExisting: false,
  ocr: { state: "idle" },
});

const HINTS: Record<LegalDocKind, string> = {
  NIB: "Dokumen NIB dari OSS",
  NPWP: "Kartu / surat keterangan NPWP",
  SPPKP: "Surat Pengukuhan PKP",
};

const ACCEPT = ATTACHMENT_MIME_TYPES.join(",");

function shownFile(s: SlotState): { name: string; src: string; preview: string | null; pdf: boolean } | null {
  if (s.pending) return { name: s.pending.name, src: s.pending.url, preview: s.pending.previewUrl, pdf: isPdf(s.pending.blob.type) };
  if (s.existing && !s.removeExisting) {
    const src = `/api/attachments/${s.existing.id}`;
    const pdf = isPdf(s.existing.mimeType);
    return { name: s.existing.filename, src, preview: pdf ? null : src, pdf };
  }
  return null;
}

const SOURCE_NOTE: Record<ReadSource, string | null> = {
  ocr: null,
  "pdf-text": "Teks diambil langsung dari PDF (tanpa OCR).",
  "pdf-ocr": "PDF hasil scan: halaman dibaca dengan OCR.",
};

function Slot({
  kind,
  slot,
  required,
  disabled,
  onFile,
  onRemove,
  onReadAgain,
}: {
  kind: LegalDocKind;
  slot: SlotState;
  required: boolean;
  disabled: boolean;
  onFile: (file: File) => void;
  onRemove: () => void;
  onReadAgain: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const file = shownFile(slot);
  const pick = (files: FileList | null | undefined) => {
    const f = files?.[0];
    if (f) onFile(f);
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-semibold">{LEGAL_DOC_LABELS[kind]}</span>
        <span className="text-xs text-mute">{required ? "wajib" : "bila PKP"}</span>
      </div>

      {file ? (
        <div className="overflow-hidden rounded-lg border border-line bg-card">
          <a href={file.src} target="_blank" rel="noreferrer" className="block bg-soft" title={file.pdf ? "Buka PDF" : "Buka gambar ukuran penuh"}>
            {file.preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- gambar lampiran privat / blob lokal, bukan aset statis
              <img src={file.preview} alt={`Lampiran ${LEGAL_DOC_LABELS[kind]}`} className="h-36 w-full object-contain" />
            ) : (
              <PdfTile />
            )}
          </a>
          <div className="flex items-center gap-2 border-t border-line px-2.5 py-2">
            <span className="min-w-0 flex-1 truncate text-xs" title={file.name}>
              {file.pdf && <span className="pill pill-plain mr-1.5 text-[10.5px]">PDF</span>}
              {file.name}
              {slot.pending && <span className="text-mute"> · belum disimpan</span>}
            </span>
            {slot.ocr.state !== "running" && (
              <button type="button" className="btn btn-sm btn-ghost" onClick={onReadAgain} disabled={disabled}>
                Baca OCR
              </button>
            )}
            <button type="button" className="btn btn-sm btn-ghost text-bad" onClick={onRemove} disabled={disabled} aria-label={`Hapus lampiran ${LEGAL_DOC_LABELS[kind]}`}>
              Hapus
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            pick(e.dataTransfer.files);
          }}
          onPaste={(e) => {
            const f = Array.from(e.clipboardData.files)[0];
            if (f) {
              e.preventDefault();
              onFile(f);
            }
          }}
          className={`flex h-[11.5rem] flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed px-3 text-center transition-colors ${
            over ? "border-acc bg-acc-soft" : "border-line hover:border-acc"
          }`}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7 text-mute" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="text-[13px] font-medium">Jatuhkan file di sini</span>
          <span className="text-xs text-mute">atau klik untuk memilih · klik lalu Ctrl+V untuk tempel</span>
          <span className="text-xs text-mute">{HINTS[kind]} · JPG/PNG/PDF, maks {ATTACHMENT_MAX_LABEL}</span>
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          pick(e.target.files);
          e.target.value = "";
        }}
      />

      <div aria-live="polite" className="min-h-4 text-xs">
        {slot.ocr.state === "running" && (
          <div className="flex items-center gap-2 text-mute">
            <span>Membaca teks… {Math.round(slot.ocr.progress * 100)}%</span>
            <span className="h-1 flex-1 overflow-hidden rounded bg-line">
              <span className="block h-full bg-acc transition-[width]" style={{ width: `${Math.round(slot.ocr.progress * 100)}%` }} />
            </span>
          </div>
        )}
        {slot.ocr.state === "error" && <span className="text-bad">{slot.ocr.message}</span>}
        {slot.ocr.state === "done" && SOURCE_NOTE[slot.ocr.source] && <span className="block text-mute">{SOURCE_NOTE[slot.ocr.source]}</span>}
        {slot.ocr.state === "done" && slot.ocr.result.detectedKind && slot.ocr.result.detectedKind !== kind && (
          <span className="text-warn">
            Teks terbaca seperti dokumen {LEGAL_DOC_LABELS[slot.ocr.result.detectedKind]}. Pastikan kotaknya benar.
          </span>
        )}
      </div>
    </div>
  );
}

/** Kotak lampiran NIB / NPWP / SPPKP dengan drag & drop. OCR & unggah diatur oleh form induk. */
export function LegalDocUploader({
  slots,
  pkp,
  disabled,
  onFile,
  onRemove,
  onReadAgain,
}: {
  slots: Record<LegalDocKind, SlotState>;
  pkp: boolean;
  disabled: boolean;
  onFile: (kind: LegalDocKind, file: File) => void;
  onRemove: (kind: LegalDocKind) => void;
  onReadAgain: (kind: LegalDocKind) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {LEGAL_DOC_KINDS.map((k) => (
        <Slot
          key={k}
          kind={k}
          slot={slots[k]}
          required={k !== "SPPKP" || pkp}
          disabled={disabled}
          onFile={(f) => onFile(k, f)}
          onRemove={() => onRemove(k)}
          onReadAgain={() => onReadAgain(k)}
        />
      ))}
    </div>
  );
}
