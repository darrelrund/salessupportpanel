import type { Worker } from "tesseract.js";

/**
 * Membaca teks dokumen legal di browser: gambar lewat OCR Tesseract (bahasa Indonesia + Inggris), PDF lewat pdf.js
 * (lapisan teks bila ada, selain itu halaman dirender lalu di-OCR). Semua aset di-host sendiri di /public/tesseract
 * dan /public/pdfjs (lihat scripts/copy-ocr-assets.mjs), jadi dokumen tidak pernah keluar dari komputer pengguna.
 * Hanya untuk komponen client.
 */
let workerPromise: Promise<Worker> | null = null;
let progressListener: ((p: number) => void) | null = null;

function getWorker(): Promise<Worker> {
  workerPromise ??= import("tesseract.js").then(({ createWorker, OEM }) =>
    createWorker(["ind", "eng"], OEM.LSTM_ONLY, {
      workerPath: "/tesseract/worker.min.js",
      corePath: "/tesseract/core",
      langPath: "/tesseract/lang",
      gzip: true,
      logger: (m) => {
        if (m.status === "recognizing text") progressListener?.(m.progress);
      },
    }),
  );
  workerPromise.catch(() => {
    workerPromise = null;
  });
  return workerPromise;
}

/** Antrean satu per satu: worker Tesseract hanya memproses satu gambar sekaligus. */
let queue: Promise<unknown> = Promise.resolve();

export function recognizeImage(image: Blob, onProgress?: (p: number) => void): Promise<string> {
  const run = async () => {
    const worker = await getWorker();
    progressListener = onProgress ?? null;
    try {
      const { data } = await worker.recognize(image);
      return data.text;
    } finally {
      progressListener = null;
    }
  };
  const result = queue.then(run, run);
  queue = result.catch(() => undefined);
  return result;
}

const MAX_SIDE = 2400;
const RECOMPRESS_ABOVE = 1.5 * 1024 * 1024;

/**
 * Siapkan gambar untuk disimpan sebagai lampiran: foto besar diperkecil (sisi terpanjang 2400 px, JPEG 88%)
 * supaya muat batas 5 MB. OCR tetap memakai file asli.
 */
export async function prepareForUpload(file: File): Promise<{ blob: Blob; name: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= RECOMPRESS_ABOVE) {
    bitmap.close();
    return { blob: file, name: file.name };
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Gagal memproses gambar"))), "image/jpeg", 0.88),
  );
  return { blob, name: file.name.replace(/\.[^.]+$/, "") + ".jpg" };
}

// ---------- PDF ----------

/** Maksimal halaman yang dibaca dari PDF (dokumen legal penting ada di halaman awal). */
const PDF_MAX_PAGES = 2;
/** Lapisan teks dianggap terpakai bila memuat cukup huruf/angka (PDF hasil scan biasanya kosong). */
const MIN_TEXT_CHARS = 30;

type PdfDoc = Awaited<ReturnType<(typeof import("pdfjs-dist"))["getDocument"]>["promise"]>;

async function openPdf(blob: Blob): Promise<PdfDoc> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  return pdfjs.getDocument({
    data: new Uint8Array(await blob.arrayBuffer()),
    cMapUrl: "/pdfjs/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "/pdfjs/standard_fonts/",
    wasmUrl: "/pdfjs/wasm/",
  }).promise;
}

async function renderPage(doc: PdfDoc, pageNo: number, targetWidth: number): Promise<Blob> {
  const page = await doc.getPage(pageNo);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: targetWidth / base.width });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Gagal merender PDF"))), "image/png"));
}

/** Teks dari lapisan teks PDF, disusun per baris (posisi y), kiri ke kanan. */
async function pdfTextLayer(doc: PdfDoc, pages: number): Promise<string> {
  const out: string[] = [];
  for (let n = 1; n <= pages; n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    const rows: { y: number; parts: { x: number; s: string }[] }[] = [];
    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const [x, y] = [item.transform[4] as number, item.transform[5] as number];
      let row = rows.find((r) => Math.abs(r.y - y) < 3);
      if (!row) rows.push((row = { y, parts: [] }));
      row.parts.push({ x, s: item.str });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) out.push(r.parts.sort((a, b) => a.x - b.x).map((p) => p.s).join(" "));
  }
  return out.join("\n");
}

/** Gambar halaman 1 PDF untuk pratinjau di form. */
export async function pdfPreview(blob: Blob): Promise<Blob> {
  const doc = await openPdf(blob);
  try {
    return await renderPage(doc, 1, 900);
  } finally {
    void doc.destroy();
  }
}

export type ReadSource = "ocr" | "pdf-text" | "pdf-ocr";

/** Baca teks dokumen (gambar atau PDF). `onProgress` 0..1 selama OCR berjalan. */
export async function readDocumentText(blob: Blob, onProgress?: (p: number) => void): Promise<{ text: string; source: ReadSource }> {
  if (blob.type !== "application/pdf") return { text: await recognizeImage(blob, onProgress), source: "ocr" };

  const doc = await openPdf(blob);
  try {
    const pages = Math.min(doc.numPages, PDF_MAX_PAGES);
    const layer = await pdfTextLayer(doc, pages);
    if ((layer.match(/[A-Za-z0-9]/g)?.length ?? 0) >= MIN_TEXT_CHARS) {
      onProgress?.(1);
      return { text: layer, source: "pdf-text" };
    }
    // PDF hasil scan: render tiap halaman (lebar 2000 px supaya teks kecil terbaca) lalu OCR.
    const texts: string[] = [];
    for (let n = 1; n <= pages; n++) {
      const image = await renderPage(doc, n, 2000);
      texts.push(await recognizeImage(image, (p) => onProgress?.((n - 1 + p) / pages)));
    }
    return { text: texts.join("\n"), source: "pdf-ocr" };
  } finally {
    void doc.destroy();
  }
}
