// Menyalin aset OCR (worker, core WASM, data bahasa ind+eng) ke public/tesseract supaya di-host sendiri:
// gambar dokumen legal diproses di browser dan tidak ada permintaan ke CDN luar.
import { cpSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const nm = join(root, "node_modules");
const out = join(root, "public", "tesseract");

mkdirSync(join(out, "core"), { recursive: true });
mkdirSync(join(out, "lang"), { recursive: true });

cpSync(join(nm, "tesseract.js", "dist", "worker.min.js"), join(out, "worker.min.js"));
for (const f of readdirSync(join(nm, "tesseract.js-core"))) {
  if (f.startsWith("tesseract-core") && f.includes("lstm")) cpSync(join(nm, "tesseract.js-core", f), join(out, "core", f));
}
for (const lang of ["ind", "eng"]) {
  cpSync(join(nm, "@tesseract.js-data", lang, "4.0.0_best_int", `${lang}.traineddata.gz`), join(out, "lang", `${lang}.traineddata.gz`));
}
console.log("Aset OCR disalin ke public/tesseract");
