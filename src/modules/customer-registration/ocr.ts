/**
 * Membaca teks hasil OCR dokumen legal customer (NIB, NPWP, SPPKP) menjadi SARAN isian form pendaftaran.
 * Murni (tanpa I/O) supaya bisa dites. Hasilnya hanya draf: SSS wajib mengecek sebelum menyimpan,
 * dan tidak ada yang tersimpan / diajukan otomatis.
 */

export const LEGAL_DOC_KINDS = ["NIB", "NPWP", "SPPKP"] as const;
export type LegalDocKind = (typeof LEGAL_DOC_KINDS)[number];

export const LEGAL_DOC_LABELS: Record<LegalDocKind, string> = {
  NIB: "NIB",
  NPWP: "NPWP",
  SPPKP: "SPPKP",
};

/** Field form pendaftaran yang bisa diisi dari OCR (dicatat di data dokumen supaya approver melihatnya). */
export const OCR_FIELD_KEYS = ["companyName", "npwp", "nib", "address", "city", "pkp"] as const;
export type OcrFieldKey = (typeof OCR_FIELD_KEYS)[number];

export type OcrFields = {
  companyName?: string;
  npwp?: string;
  nib?: string;
  address?: string;
  city?: string;
  pkp?: boolean;
};

export type OcrResult = {
  /** Jenis dokumen yang terbaca dari teksnya (null bila tidak dikenali). */
  detectedKind: LegalDocKind | null;
  fields: OcrFields;
};

/** Huruf yang sering tertukar dengan angka oleh OCR. Hanya dipakai di dalam deret angka. */
const DIGIT_FIXES: Record<string, string> = { O: "0", o: "0", D: "0", I: "1", l: "1", "|": "1", S: "5", B: "8" };

function fixDigits(s: string): string {
  return s.replace(/[OoDIl|SB]/g, (c) => DIGIT_FIXES[c] ?? c);
}

/** Deret "angka" (boleh berisi pemisah . - spasi dan huruf mirip angka) dengan tepat `len` digit. */
function findDigitRun(text: string, len: number): string | null {
  const re = /[0-9OoDIl|SB][0-9OoDIl|SB.\-\s]{8,30}[0-9OoDIl|SB]/g;
  for (const m of text.matchAll(re)) {
    // Deret bisa menempel ke angka lain yang dipisah spasi (mis. tahun), jadi coba setiap potongan berurutan.
    const parts = m[0].trim().split(/\s+/);
    for (let i = 0; i < parts.length; i++) {
      for (let j = i; j < parts.length; j++) {
        const chunk = parts.slice(i, j + 1).join("");
        const digits = fixDigits(chunk).replace(/[^0-9]/g, "");
        if (digits.length > len) break;
        const realDigits = chunk.replace(/[^0-9]/g, "").length;
        // Minimal 80% karakter memang angka, supaya kata biasa tidak dianggap nomor.
        if (digits.length === len && realDigits >= len * 0.8) return digits;
      }
    }
  }
  return null;
}

/** Format NPWP 15 digit: 01.234.567.8-901.000. NPWP 16 digit (format baru) ditulis polos. */
export function formatNpwp(digits: string): string {
  if (digits.length === 15) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}.${digits.slice(8, 9)}-${digits.slice(9, 12)}.${digits.slice(12)}`;
  }
  return digits;
}

function lines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** Nilai setelah label "Label : nilai" pada baris yang sama, atau baris berikutnya bila kosong. */
function labeled(ls: string[], label: RegExp): string | null {
  for (let i = 0; i < ls.length; i++) {
    const m = ls[i]!.match(label);
    if (!m) continue;
    const rest = ls[i]!.slice((m.index ?? 0) + m[0].length).replace(/^\s*[:;=\-]?\s*/, "").trim();
    if (rest.length >= 3) return rest;
    const next = ls[i + 1];
    if (next && next.length >= 3) return next;
  }
  return null;
}

const ENTITY = /^(PT|P\.T\.|CV|C\.V\.|UD|PD|KOPERASI|YAYASAN)\b/i;

function cleanName(s: string): string {
  return s.replace(/^[^A-Za-z0-9]+/, "").replace(/[^A-Za-z0-9.)]+$/, "").replace(/\s+/g, " ").trim();
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase());
}

/** Kota dari baris "Kota/Kabupaten : X" atau dari pola "KOTA X" / "KAB. X" di alamat. */
function findCity(ls: string[], address: string | null): string | null {
  const byLabel = labeled(ls, /\b(kabupaten\s*\/\s*kota|kota\s*\/\s*kabupaten|kab(?:upaten)?\.?\s*\/\s*kota)\b/i);
  const source = [byLabel, address, ...ls].filter(Boolean) as string[];
  for (const s of source) {
    const m = s.match(/\b(?:KOTA(?:\s+ADM(?:INISTRASI)?\.?)?|KAB(?:UPATEN)?\.?)\s+([A-Z][A-Za-z ]{2,30}?)(?:[,.\d]|\s+-|\s+(?:PROV|KODE|JAWA|DKI|BANTEN)|$)/i);
    if (m) return titleCase(m[1]!.trim());
  }
  return null;
}

export function detectKind(text: string): LegalDocKind | null {
  const t = text.toUpperCase();
  if (/PENGUKUHAN\s+PENGUSAHA\s+KENA\s+PAJAK|\bSPPKP\b/.test(t)) return "SPPKP";
  if (/NOMOR\s+INDUK\s+BERUSAHA|\bNIB\b|PERIZINAN\s+BERUSAHA|\bOSS\b/.test(t)) return "NIB";
  if (/NOMOR\s+POKOK\s+WAJIB\s+PAJAK|\bNPWP\b|DIREKTORAT\s+JENDERAL\s+PAJAK/.test(t)) return "NPWP";
  return null;
}

/** Ubah teks OCR menjadi saran isian. `kind` = slot tempat file dijatuhkan (jenis yang dimaksud SSS). */
export function parseLegalDocText(text: string, kind: LegalDocKind): OcrResult {
  const ls = lines(text);
  const detectedKind = detectKind(text);
  const fields: OcrFields = {};

  // NIB: 13 digit. Cari dekat label dulu, lalu di seluruh teks (hanya untuk dokumen NIB).
  const nibLine = labeled(ls, /nomor\s+induk\s+berusaha|\bNIB\b/i);
  const nib = (nibLine && findDigitRun(nibLine, 13)) || (kind === "NIB" ? findDigitRun(text, 13) : null);
  if (nib) fields.nib = nib;

  // NPWP: 15 digit (lama) atau 16 digit (baru). NIB juga memuat NPWP, jadi selalu dicari.
  const npwpLine = labeled(ls, /\bNPWP\b|nomor\s+pokok\s+wajib\s+pajak/i);
  const npwp =
    (npwpLine && (findDigitRun(npwpLine, 15) ?? findDigitRun(npwpLine, 16))) ||
    findDigitRun(text, 15) ||
    (kind !== "NIB" ? findDigitRun(text, 16) : null);
  if (npwp) fields.npwp = formatNpwp(npwp);

  // Nama: label khusus per dokumen, lalu baris yang diawali PT/CV/dst.
  const nameByLabel = labeled(ls, /nama\s+(pelaku\s+usaha|wajib\s+pajak|perusahaan|pkp)|^nama\b/i);
  const nameLine = nameByLabel && !/^\d/.test(nameByLabel) ? nameByLabel : ls.find((l) => ENTITY.test(l));
  if (nameLine) {
    const name = cleanName(nameLine);
    if (name.length >= 3) fields.companyName = name;
  }

  const address = labeled(ls, /alamat(\s+(kantor|usaha|wajib\s+pajak|lengkap))?/i);
  if (address) fields.address = address.replace(/\s+/g, " ").trim();
  const city = findCity(ls, address);
  if (city) fields.city = city;

  // SPPKP ada = customer PKP. Dokumen lain tidak membuktikan non-PKP, jadi tidak diisi false.
  if (kind === "SPPKP" || detectedKind === "SPPKP") fields.pkp = true;

  return { detectedKind, fields };
}

/** Field yang akan berubah bila saran OCR diterapkan ke form (nilai sama tidak dihitung). */
export function ocrChanges<T extends OcrFields>(current: T, fields: OcrFields): (keyof OcrFields)[] {
  return (Object.keys(fields) as (keyof OcrFields)[]).filter((k) => fields[k] !== undefined && fields[k] !== current[k]);
}
