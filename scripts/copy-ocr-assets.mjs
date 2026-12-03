// Menyalin aset OCR & PDF ke public/ supaya di-host sendiri: dokumen legal diproses di browser
// dan tidak ada permintaan ke CDN luar.
//  - public/tesseract: worker, core WASM, data bahasa ind+eng (Tesseract)
//  - public/pdfjs: worker, font standar, cmaps, decoder WASM (pdf.js, untuk membaca PDF)
import { cpSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const nm = join(root, "node_modules");

const tess = join(root, "public", "tesseract");
mkdirSync(join(tess, "core"), { recursive: true });
mkdirSync(join(tess, "lang"), { recursive: true });
cpSync(join(nm, "tesseract.js", "dist", "worker.min.js"), join(tess, "worker.min.js"));
for (const f of readdirSync(join(nm, "tesseract.js-core"))) {
  if (f.startsWith("tesseract-core") && f.includes("lstm")) cpSync(join(nm, "tesseract.js-core", f), join(tess, "core", f));
}
for (const lang of ["ind", "eng"]) {
  cpSync(join(nm, "@tesseract.js-data", lang, "4.0.0_best_int", `${lang}.traineddata.gz`), join(tess, "lang", `${lang}.traineddata.gz`));
}

const pdf = join(root, "public", "pdfjs");
mkdirSync(pdf, { recursive: true });
cpSync(join(nm, "pdfjs-dist", "build", "pdf.worker.min.mjs"), join(pdf, "pdf.worker.min.mjs"));
for (const dir of ["standard_fonts", "cmaps", "wasm"]) {
  cpSync(join(nm, "pdfjs-dist", dir), join(pdf, dir), { recursive: true });
}
console.log("Aset OCR & PDF disalin ke public/tesseract dan public/pdfjs");
