import type { Worker } from "tesseract.js";

/**
 * OCR di browser (Tesseract, bahasa Indonesia + Inggris). Semua aset di-host sendiri di /public/tesseract
 * (lihat scripts/copy-tesseract-assets.mjs), jadi gambar dokumen legal tidak pernah keluar dari komputer pengguna.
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
