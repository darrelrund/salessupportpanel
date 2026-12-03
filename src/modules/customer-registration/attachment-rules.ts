import { LEGAL_DOC_KINDS, type LegalDocKind } from "./ocr";

/** Lampiran dokumen legal: gambar saja (OCR berjalan di browser dan belum membaca PDF). */
export const ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;
export const ATTACHMENT_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type AttachmentMime = (typeof ATTACHMENT_MIME_TYPES)[number];

export const isLegalDocKind = (k: unknown): k is LegalDocKind => typeof k === "string" && (LEGAL_DOC_KINDS as readonly string[]).includes(k);

/** Jenis file dari isinya (magic bytes), bukan dari nama / header yang dikirim browser. */
export function sniffImageMime(bytes: Uint8Array): AttachmentMime | null {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (
    b.length >= 12 &&
    String.fromCharCode(b[0]!, b[1]!, b[2]!, b[3]!) === "RIFF" &&
    String.fromCharCode(b[8]!, b[9]!, b[10]!, b[11]!) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

/** Nama file aman untuk disimpan / ditampilkan. */
export function safeFilename(name: string): string {
  const cleaned = name.replace(/[\\/\0-\x1f"<>|:*?]+/g, "_").trim().slice(-120);
  return cleaned || "lampiran";
}
