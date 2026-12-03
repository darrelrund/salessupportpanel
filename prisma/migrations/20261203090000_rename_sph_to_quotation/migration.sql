-- Istilah "SPH" diganti "Quotation" di seluruh aplikasi.
ALTER TYPE "DocumentType" RENAME VALUE 'SPH' TO 'QUOTATION';

-- Nomor dan judul dokumen yang sudah ada mengikuti istilah baru: SPH/2026/12/0001 -> QUO/2026/12/0001.
-- Urutan nomor tidak berubah, jadi nomor tetap unik dan tidak di-reuse.
UPDATE "Document" SET "number" = 'QUO/' || substring("number" from 5) WHERE "number" LIKE 'SPH/%';
UPDATE "Document" SET "title" = 'Quotation ' || substring("title" from 5) WHERE "title" LIKE 'SPH %';

-- Counter penomoran ikut pindah agar quotation berikutnya melanjutkan urutan yang sama.
UPDATE "DocumentCounter" SET "key" = 'QUO-' || substring("key" from 5) WHERE "key" LIKE 'SPH-%';

-- Catatan: audit log tidak diubah (append-only). Baris lama tetap menyebut nomor SPH di metadata.
