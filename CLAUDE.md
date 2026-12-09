# CLAUDE.md — Sales Support Hub

Panduan untuk Claude Code saat bekerja di repo ini. Baca seluruh file ini sebelum menulis kode.

## Ringkasan proyek

**Sales Support Hub** adalah web app internal PT Green Chemicals Indonesia (GCI) untuk alur kerja Sales ↔ Sales
Support (SS): pengajuan dokumen (mis. Quotation), antrean tugas, dan approval berjenjang.
Data master (customer, produk, riwayat order) berasal dari **Odoo**. Di Fase 1, data itu masih mock
dan diakses lewat adapter.

**Spesifikasi produk lengkap** ada di [docs/SPEC.md](docs/SPEC.md) ("Spesifikasi Fitur Sales Support Hub (Prototipe)",
2 Des 2026, berdasarkan SOP Departemen Bisnis revisi 202609; keputusan repo ada di header "Catatan repo"-nya). Repo ini memakai SPEC.md sebagai acuan fitur, tetapi **aturan di CLAUDE.md
menang** bila bertentangan (mis. format nomor dan jalur approval Quotation di bawah). Prototipe itu sendiri (vanilla JS,
localStorage) hanya referensi UI dan tidak dipakai sebagai kode.

## Istilah

Pakai **"Quotation"** di UI, kode, dan dokumentasi. Jangan memakai istilah "SPH" (Surat Penawaran Harga); istilah
itu hanya masih muncul di `docs/SPEC.md` karena dokumen tersebut sumber asli dari SOP.

## Stack

- **Next.js** (App Router) + **TypeScript** (mode `strict`)
- **PostgreSQL** + **Prisma** ORM
- Validasi input: **Zod**, dipakai bersama di form (client) dan server action / route handler
- Bahasa UI: **Bahasa Indonesia**. Nama kode (variabel, fungsi, tabel) dalam **bahasa Inggris**.

## Peran pengguna

| Peran (enum)      | Label UI      | Tugas utama                                             |
|-------------------|---------------|---------------------------------------------------------|
| `SALES`           | Sales         | PE / TSE / BDM. Membuat RFQ & Pengajuan Credit Limit    |
| `SSS`             | SSS           | Sales Support Specialist: membuat & mengajukan Quotation      |
| `LEADER_SS`       | Leader SS     | Leader / Head Sales Support. Approver Quotation khusus; sign-for LB di Quotation rutin |
| `LEADER_BISNIS`   | Leader Bisnis | SBP. Approver semua Quotation                                 |
| `CCO`             | CCO           | Approver Quotation khusus                                     |
| `CEO`             | CEO           | Approver Quotation dengan diskon > 50%                        |
| `FINANCE`         | Finance       | Approver terakhir Credit Limit & Pendaftaran Customer         |
| `PPIC`            | PPIC          | Approver terakhir PPB, MM, PPR (formulir)                     |
| `SUPPLY_CHAIN`    | Supply Chain  | Verifikasi barang di PPR (mengisi bagian Supply Chain)        |
| `FAT`             | FAT           | Approver PPR                                                  |
| `SR_FTE`          | Sr. FTE       | Approver pertama Dukungan Teknis (mengisi penugasan FTE)      |
| `FTE`             | FTE           | Approver Dukungan Teknis; pembuat Laporan Hasil Trial         |
| `DEPUTY`          | Deputy        | Approver terakhir Laporan Hasil Trial                         |

Peran lain di SPEC.md (Logistik, dst.) ditambahkan saat modulnya dibangun.

Otorisasi selalu dicek di **server**. Menyembunyikan tombol di UI tidak cukup.

## Aturan bisnis (WAJIB, jangan dilanggar)

### Approval engine
- Aksi yang tersedia hanya: **Setujui** (`APPROVE`), **Tolak** (`REJECT`), **Kembalikan** (`RETURN`, dikirim
  balik ke pengaju untuk direvisi).
- **Catatan wajib saat Tolak dan Kembalikan.** Validasi di server: tolak request jika catatan kosong atau hanya spasi.
- **TIDAK ADA auto-approve** dalam bentuk apa pun: tidak ada timeout, bypass, approval otomatis karena
  pengaju = approver, atau skip step. Setiap step harus disetujui manual oleh pengguna dengan peran yang tepat.
- Pengaju tidak boleh menyetujui dokumennya sendiri, dan peran pengaju tidak boleh ada di jalur approval-nya.
- Jalur approval (`chain`, urutan peran) dihitung oleh **modul dokumen** dari isinya saat diajukan, lalu
  **disimpan di dokumen** (`Document.chain`) supaya tidak berubah di tengah proses. Saat dikembalikan dan
  diajukan ulang, jalur dihitung ulang. Jalur kosong ditolak (tidak ada dokumen yang lolos tanpa approval).
- Setiap transisi status dicatat di audit log.

### Modul Quotation
- Quotation **dibuat dan diajukan oleh SSS**.
- **Jalur approval** (dihitung di server, `src/modules/quotation/rules.ts`):
  - **Quotation rutin** → **Leader Bisnis**. Tampil di UI sebagai SSS (pengaju) → Leader Bisnis.
  - **Quotation khusus** → **Leader Bisnis → Leader SS → CCO**, ditambah **CEO** bila ada diskon **> 50%**.
  - Quotation khusus bila: masa berlaku **> 30 hari**, ada diskon **> 35%**, atau jenis penawaran khusus
    (Kontrak, Consignment, Project coating, Template customer).
  - **Sign-for:** pada Quotation **rutin** (jalur tersimpan persis `[LEADER_BISNIS]`), **Leader SS** boleh menindak
    langkah Leader Bisnis (mis. LB di site). Aksi sama (Setujui / Tolak / Kembalikan, catatan tetap wajib), pengaju tetap
    dilarang, tercatat `ApprovalRecord.signFor` + audit "Sign-for Leader Bisnis". Diturunkan dari jalur yang tersimpan
    (`signForRoles`, `src/lib/approval/engine.ts`). Tidak berlaku untuk Quotation khusus atau dokumen lain. Di `/tasks`
    tampil di bagian terpisah "Bisa sign-for" dan tidak dihitung di badge / SLA Leader SS.
- **TOP (Term of Payment):** pilihan CBD, 14, 30, 45 hari.
  - Standar: customer dengan **< 3 repeat order** memakai **CBD**.
  - TOP kredit untuk customer < 3 repeat order **boleh dipilih tetapi ditandai "TOP di luar standar"**
    (`topException`). Leader Bisnis yang memutuskan saat approval. Sistem tidak memblokir, tidak menyetujui sendiri.
  - **Repeat order** = sales order Odoo berstatus `confirmed` atau `done`, dihitung sepanjang waktu
    (via `OdooAdapter`). Order `draft`/`cancelled` tidak dihitung.
  - Tanda TOP dan alasan Quotation khusus dihitung ulang di **server** saat simpan dan saat diajukan.
- **Harga per baris** (`src/modules/quotation/pricing.ts`, dihitung **server** dari Odoo, tidak bisa diedit di form):
  produk dipilih lewat cari → product family → variant; kemasan **Pail 25 L / Drum 200 L / IBC 1.000 L** (hanya yang
  tersedia untuk produk itu). Initial price (per kemasan) = harga PL per liter × isi kemasan; final price = initial ×
  (1 − diskon %); subtotal = final × qty. Di data baris: `unitPrice` = initial, `netPrice` = final, `uom` = label kemasan.
- **PIC & pengiriman:** email PIC + cc; Franco atau FOB dengan detail recipient; delivery time (teks bebas); additional
  term. Draf boleh belum lengkap, tetapi **pengajuan ditolak server** bila ada kekurangan (`quotationGaps`): minimal satu
  produk, Franco: perusahaan, PIC, telepon recipient, alamat, kota; FOB: titik serah, perusahaan, PIC recipient.
- **Peringatan credit limit:** piutang (Odoo) + nilai Quotation > **90%** limit (`creditUsage`, limit dari
  `currentLimitFor`), kecuali CBD. Snapshot disimpan di `data.credit`; tampil di form, detail, dan approval. Hanya menandai.
- **Quotation Letter** (F-P-BIS-01-01, `/quotations/[id]/letter`): surat dari snapshot Quotation (kemasan, final price,
  subtotal, **PPN 11%**, total, IDR, TOP, validity, delivery time, Franco/FOB, additional term, rekening, Created by,
  Approved by dari `ApprovalRecord` termasuk sign-for). Watermark "DRAF" sampai `APPROVED`. Cetak / simpan PDF lewat
  browser (PDF server-side Fase 2). Profil perusahaan & rekening dari env `COMPANY_*` (`src/lib/company.ts`).
  Tidak mengirim apa pun ke customer.

### RFQ (permintaan Quotation dari Sales, P-BIS-01/02)
- Sales membuat RFQ (`QuotationRequest`, bukan `Document`, tanpa approval): `NEW → ACCEPTED → QUOTED`, atau
  `CANCELLED` oleh Sales pembuatnya (alasan wajib) selama belum `QUOTED`.
- SSS mana pun boleh menerima RFQ `NEW`; hanya SSS yang menerima yang membuat Quotation darinya.
- Harga target Sales diterjemahkan menjadi diskon dari list price (`discountForTarget`), jadi aturan Quotation
  khusus tetap berlaku. Menerima RFQ tidak menyetujui apa pun.
- **RFQ lengkap:** Sales juga mengisi PIC (email + cc), Franco/FOB dengan detail recipient, dan delivery time. RFQ
  langsung terkirim (tanpa draf), jadi server menolak RFQ yang kurang field wajib pengiriman (aturan sama dengan
  `quotationGaps`); field kosong diisi dari data customer (`withDeliveryDefaults`). "Buat Quotation" membawa semuanya,
  sehingga Quotation dari RFQ lengkap bisa langsung diajukan.
- **RFQ customer baru (prospek):** Sales boleh mengisi customer yang belum di Odoo (`prospect`; `customerId` kosong).
  SSS yang menangani membuat Pendaftaran Customer dari data prospek (`/customer-registrations/new?rfq=`, satu per RFQ,
  `QuotationRequest.registrationId`), lalu klik "Hubungkan ke customer Odoo" setelah customer terdaftar (audit
  `RFQ_CUSTOMER_LINKED`). **Quotation baru bisa dibuat setelah terhubung** (`canQuoteRfq`), supaya repeat order, TOP,
  dan credit limit tetap dari Odoo. Template balasan "Customer baru: proses pendaftaran" hanya untuk RFQ prospek.
- **Balasan ke Sales** (`RfqReply`, template di `src/modules/rfq/reply-templates.ts`): SSS menerima RFQ lewat
  "Terima & balas" (pratinjau template → edit → kirim; RFQ `NEW` sekaligus diterima). Setelah itu hanya SSS yang
  menangani yang boleh membalas (`replyPermission`). Template: Konfirmasi diterima, Customer baru (prospek), Butuh data tambahan, Update
  progres, Quotation sudah dibuat. Teks dengan placeholder `[isi …]` / `[sebutkan …]` ditolak server. Balasan hanya
  di aplikasi (internal, append-only, audit `RFQ_REPLIED`), muncul di "Pesan & alarm" Sales sampai dibaca; tidak
  dikirim ke customer. Email/WA otomatis menyusul di Fase 2 (sementara ada tombol "Salin teks").

### SLA (`src/lib/sla/`)
- Jam kerja Senin–Jumat 08.00–17.00 WIB (9 jam/hari), hari libur belum dihitung.
- Terima RFQ 4 jam kerja; approval Leader Bisnis / Leader SS / Finance 1 hari kerja, CCO / CEO 2 hari kerja,
  peran lain 1 hari kerja; kirim setelah disetujui 1 hari kerja; arsip 7 hari kalender.
- SLA **hanya menandai** (Antrean tugas, badge merah di sidebar). Tidak pernah memicu aksi otomatis.

### Langkah setelah approval (Kirim & Arsip, `src/lib/documents/registry.ts`)
- Status tetap `APPROVED`; kemajuan dicatat di `sentAt` / `archivedAt` (+ audit `DOCUMENT_SENT` / `DOCUMENT_ARCHIVED`).
- Quotation & Penerimaan PO: kirim lalu arsip, oleh pembuatnya. Credit Limit & Pendaftaran Customer: hanya
  "simpan di Odoo" oleh Leader SS. Semua langkah diklik manual; sistem tidak mengirim apa pun sendiri.

### Credit Limit, Pendaftaran Customer, Penerimaan PO (P-BIS-04, P-BIS-06)
- **Pengajuan Credit Limit:** dibuat Sales; jalur Leader Bisnis → Leader SS → Finance. Limit berlaku untuk cek PO =
  pengajuan terakhir yang disetujui di aplikasi, selain itu limit di Odoo (Fase 1 belum menulis ke Odoo).
- **Pendaftaran Customer:** dibuat SSS; jalur Leader SS → Finance. Tidak bisa diajukan sebelum nomor + dokumen
  NIB/NPWP lengkap (dan SPPKP bila PKP).
- **Lampiran & OCR pendaftaran:** SSS menjatuhkan file NIB / NPWP / SPPKP (**JPG, PNG, atau PDF**, maks 10 MB, satu
  per jenis; tabel `Attachment`). Dibaca **di browser**: gambar lewat OCR Tesseract; PDF lewat pdf.js (lapisan teks bila
  ada, PDF scan dirender lalu di-OCR, maks 2 halaman). Aset di-host sendiri (`public/tesseract`, `public/pdfjs`,
  disalin saat `npm install` oleh `scripts/copy-ocr-assets.mjs`), jadi file tidak dikirim ke layanan luar.
  Hasil OCR (`src/modules/customer-registration/ocr.ts`) hanya **saran** yang diterapkan SSS dengan klik dan ditandai
  "OCR · cek ulang"; tidak pernah menyimpan / mengajukan sendiri. Field yang diisi dari OCR disimpan di data dokumen
  (`ocrFields`, `ocrSources`) dan bertanda "OCR" di detail / approval. Bila ada, SSS **wajib mencentang** "Isian sudah
  dicocokkan dengan dokumen asli" (`ocrVerified`, reset saat OCR diterapkan lagi); server menolak pengajuan tanpa itu.
  Audit pengajuan mencatat nama file lampiran dan jumlah isian OCR. Lampiran hanya bisa diubah pembuatnya selama draf /
  dikembalikan (dicek di server, jenis file dicek dari isinya); file dilayani `/api/attachments/[id]` mengikuti
  visibilitas dokumen. Tambah/ganti/hapus lampiran masuk audit log.
- **Penerimaan PO:** dicatat SSS dari Quotation yang `APPROVED` untuk customer yang sama; jalur Leader SS.
  Sistem membandingkan PO vs Quotation (produk, harga net, TOP, masa berlaku = mismatch; qty / item tidak dipesan
  = info) dan cek credit limit (piutang + PO > limit, kecuali CBD). Mismatch wajib diberi penjelasan SSS saat
  diajukan. Semua cek hanya menandai; keputusan di approver.
- Biaya kirim (Franco/FOB + tarif acuan) di Quotation hanya estimasi acuan dan **tidak** masuk total.

### Formulir online (Tahap B, `src/lib/forms/`, `src/modules/forms/definitions.ts`)
- Mesin formulir deklaratif: satu `FormDef` per formulir (field header, tabel baris, `sections` yang diisi approver,
  `chain(data)`, `flags`, `extraGaps`). Schema Zod, kekurangan (`formGaps`), dan jalur dihitung dari definisi yang sama
  di form (client) dan server. Data di `Document.data` (`{fields, tables, sections, lookup}`), tanpa tabel per formulir.
  Rute generik `/forms`, `/forms/[code]`, `/forms/[code]/new`, `/forms/[code]/[id]`, `/forms/[code]/[id]/edit`.
- Formulir & jalur (pembuat → approver):
  | Kode | Formulir | Pembuat | Jalur |
  |---|---|---|---|
  | PCL | F-KB-BIS-01-10 List Penerima Parcel | Sales, Leader SS | Leader Bisnis |
  | MON | F-KB-BIS-01-03 Monitoring Min Max Stock WH Customer | Sales | Leader Bisnis |
  | PPB | F-P-BIS-07-01 Permintaan Persiapan / Pengiriman Barang | Sales | SSS → PPIC; ada baris tanpa PR/RO: SSS → Leader Bisnis → CCO → PPIC |
  | MM | F-P-BIS-08-01 Permintaan Stock Min Max | Sales | Leader SS → Leader Bisnis → Finance → PPIC |
  | PPR | F-P-BIS-08-02 Peminjaman / Penarikan / Repacking | Leader SS | Leader Bisnis → Supply Chain → FAT → PPIC |
  | DT | F-P-BIS-09-02 Permintaan Dukungan Teknis | Sales | Sr. FTE → FTE |
  | TRL | F-P-BIS-09-04 Laporan Hasil Trial | Sales, FTE | Leader Bisnis → Deputy |
- **Bagian approver** (`sections`, `fillBy`): diisi peran langkah itu saat **Setujui** dan wajib lengkap (divalidasi
  server lewat hook `prepare` di `actOnDocument`, disimpan di transaksi yang sama, audit `FORM_SECTION_FILLED`).
  Tolak / Kembalikan tidak butuh isian. PPB: bagian SSS (due date, isi awal = diajukan + 7 hari kerja, bisa diubah);
  PPR: verifikasi Supply Chain; DT: penugasan Sr. FTE (usulan).
- **Tanda hanya menandai** (tidak memblokir): DT diajukan < H-3 dari tanggal dibutuhkan; TRL dilaporkan < H+7 setelah
  trial; MON stok di bawah min / di atas max, umur kirim terakhir > 120 hari Waspada, > 180 hari Deadstock (usulan);
  PPB baris tanpa PR/RO. MON/MM: max ≥ min wajib (kekurangan).
- Setelah disetujui: hanya langkah Arsip ("Simpan formulir di DMS") oleh pembuat, diklik manual.
- Field bertanda "(usulan)" di definisi tidak disebut di spesifikasi; sudah direview user (8 Des 2026).

### Penomoran dokumen
- Nomor dokumen dibuat **otomatis oleh server**, unik, dan tidak boleh bentrok saat ada request bersamaan
  (gunakan counter di DB dalam transaksi / row lock, jangan `MAX()+1`).
- Format: `QUO/{YYYY}/{MM}/{seq 4 digit}`, mis. `QUO/2026/12/0001`. Sequence reset per bulan.
  Prefix per jenis dokumen ada di `DOCUMENT_PREFIX` (`src/lib/numbering/format.ts`); jenis dokumen lain memakai
  pola yang sama (`{PREFIX}/{YYYY}/{MM}/{seq}`), bukan format `XXX-2612-001` dari prototipe. Saat ini:
  `QUO` Quotation, `CL` Credit Limit, `REG` Pendaftaran Customer, `POA` Penerimaan PO, `RFQ` RFQ, dan formulir
  `PCL`, `MON`, `PPB`, `MM`, `PPR`, `DT`, `TRL`.
- Nomor diberikan saat dokumen **disubmit** (draft belum punya nomor).
- Nomor tidak pernah di-reuse, termasuk untuk dokumen yang ditolak.

### Audit log
- Catat: siapa, kapan, aksi, entitas + id, status sebelum → sesudah, catatan.
- Audit log **append-only**: tidak ada update/delete dari aplikasi.

## Integrasi Odoo

- Semua akses data Odoo lewat interface `OdooAdapter` (customer, produk, riwayat order).
- Produk (`OdooProduct`): `family`, `variant` (satu variant = satu produk), `pricePerLiter` (harga PL), `packagings`
  (`PAIL` / `DRUM` / `IBC`), `densityKgPerL` (untuk berat estimasi ongkir). Harga pricelist juga per liter.
- Fase 1: implementasi `MockOdooAdapter` dengan data mock (mis. customer baru, customer dengan 1–2 order,
  dan customer dengan ≥ 3 order, supaya aturan TOP bisa dites).
- Kode bisnis **tidak boleh** bergantung langsung pada implementasi mock. Pilih implementasi lewat env/config
  supaya nanti bisa diganti ke adapter Odoo asli (XML-RPC/JSON-RPC) tanpa mengubah logika bisnis.

## Navigasi (menu bar atas)

Layout gaya ERP (SAP B1): top bar abu-abu gelap (token `--bar*` di `globals.css`) berupa **toolbar aksi** (`app-bar.tsx`, `toolbar.tsx`): "+ Baru" per peran,
Refresh, ⏮ ◀ ▶ ⏭ pindah antar dokumen dengan urutan yang sama seperti halaman daftarnya (`/api/record-nav`,
`src/lib/record-nav/`), Cari di daftar, Cetak, Salin tautan, Bantuan (pintasan keyboard), lalu pencarian global `/search`,
lonceng Pesan & alarm, Antrean tugas, dan menu akun. Toolbar hanya navigasi / tampilan, tidak mengubah data.
Di bawahnya baris konteks (breadcrumb + dropdown pindah section) dan status bar di bawah. Navigasi modul ada di Cockpit
kiri; di HP lewat tombol ☰. Saat dicetak, semua elemen shell disembunyikan.
Side stack (gaya SAP B1, layar ≥ 1024 px, bisa diciutkan, pilihan disimpan per browser):
- Kiri **Cockpit**: menu bertumpuk per modul (`cockpit-panel.tsx`).
- Kanan **Dokumen terbuka** + **Pesan & alarm** (`info-panel.tsx`, data dari `src/lib/side-stack/`): jumlah dokumen
  belum selesai per jenis dan alarm (lewat / hampir lewat SLA, dikembalikan, PO over limit, ditolak 7 hari terakhir).
  Alarm hanya menandai dan menautkan, tidak memicu aksi. Terbuka otomatis di layar ≥ 1720 px, selain itu rel ikon.

| Kategori | Menu | Route | Sumber data |
|---|---|---|---|
| Sales | Overview | `/overview` (halaman awal) | DB aplikasi |
| Sales | Antrean tugas | `/tasks` | DB aplikasi |
| Sales | Permintaan (RFQ) | `/rfq` | DB aplikasi |
| Sales | Quotation | `/quotations` | DB aplikasi |
| Sales | Penerimaan PO | `/purchase-orders` | DB aplikasi + `OdooAdapter` (limit, piutang) |
| Sales | Performance | `/performance` | DB aplikasi (quotation yang diajukan) |
| Sales | Biaya Pengiriman | `/shipping-costs`, `/shipping-costs/[id]` | `OdooAdapter.getShippingRates()` (mock) |
| Customer | Customer Database | `/customers`, `/customers/[id]` | `OdooAdapter` (mock) |
| Customer | Pendaftaran Customer | `/customer-registrations` | DB aplikasi |
| Customer | Credit Limit | `/credit-limits` | DB aplikasi + `OdooAdapter` |
| Product | Daftar Produk | `/products` | `OdooAdapter` (mock) |
| Product | Pricelist | `/pricelist` | `OdooAdapter.getPricelists()` (mock) |
| Formulir | 7 formulir + Semua formulir | `/forms/<kode>`, `/forms` | DB aplikasi (+ `OdooAdapter` untuk customer/produk) |
| — | Pencarian global | `/search?q=` | `OdooAdapter` (customer, produk) + DB aplikasi (dokumen, RFQ), ikut aturan visibilitas |

Menu baru cukup ditambahkan di `NAV` (`src/components/shell/nav.tsx`); menu bar, breadcrumb, dropdown pindah section,
dan menu HP membacanya dari sana. Pintasan "+ Buat" per peran ada di `QUICK_CREATE` di file yang sama.
Jenis dokumen approval baru didaftarkan di `src/lib/documents/registry.ts` (rute, pembuat, langkah kirim/arsip)
dan memakai `submitDocumentTx` / `DocumentWorkflow` bersama.

## Ruang lingkup Fase 1

1. Login sederhana + peran di atas (seed user per peran untuk development)
2. Antrean tugas per pengguna (dokumen yang menunggu aksi pengguna tersebut)
3. Approval engine (Setujui / Tolak / Kembalikan) dengan jalur per dokumen
4. Penomoran dokumen otomatis + audit log
5. Modul Penawaran: form Quotation + diskon + aturan TOP + Quotation rutin/khusus
6. `OdooAdapter` dengan data mock

## Roadmap (jangan dibangun tanpa diminta)

Tujuan akhir platform: mengotomasi pekerjaan Sales Support. Fitur berikut **di luar Fase 1**, tetapi
arsitektur Fase 1 harus memudahkan penambahannya:

Urutan detail dan isi tiap fitur ada di [docs/SPEC.md](docs/SPEC.md). Garis besar:

- **Fase 2:** PDF Quotation Letter server-side; notifikasi email/WA + reminder tugas tertahan.
  (Mesin formulir Tahap B sudah dibangun, lihat "Formulir online".)
  Alur "otomatis" dari SPEC.md (Tahap C) = draf / pengingat yang diklik personel, direncanakan terpisah.
- **Fase 3:** draf SO di Odoo dari Penerimaan PO, Monitoring Pengiriman;
  OCR PO untuk auto-fill (OCR NIB/NPWP/SPPKP sudah ada di Pendaftaran Customer); Duet (AI) untuk rekomendasi; adapter Odoo asli.
- Belum dijadwalkan: Pantau Min-Max, laporan/dashboard, SSO.

Notifikasi, OCR, dan Duet (AI) hanya membantu mengisi, mengingatkan, dan memberi saran (berlabel "Draf AI").
Semuanya **tidak boleh** mengambil keputusan approval, mengubah status/harga/limit, atau mengirim ke customer
tanpa klik personel. API key AI hanya di server.

## Struktur kode (target)

```
src/
  app/                 # routes Next.js (UI + server actions / route handlers)
  lib/
    auth/              # sesi & cek peran
    approval/          # approval engine (state machine, murni & teruji)
    documents/         # registry jenis dokumen, submit bersama, kirim/arsip, query
    sla/               # jam kerja & aturan SLA (murni)
    tasks/             # antrean tugas gabungan (approval, draf, kirim/arsip, RFQ)
    numbering/         # generator nomor dokumen
    audit/             # pencatatan audit log
    odoo/              # OdooAdapter interface + MockOdooAdapter
  modules/
    quotation/         # Quotation: schema Zod, aturan TOP & jalur (rules.ts), service, riwayat diskon
    rfq/               # RFQ dari Sales
    credit-limit/      # Pengajuan Credit Limit
    customer-registration/
    purchase-order/    # Penerimaan PO: cek PO vs Quotation & credit limit
    shipping/          # Franco/FOB & estimasi ongkir
    forms/             # definisi 7 formulir Tahap B + service (mesin di src/lib/forms)
docs/
  SPEC.md              # spesifikasi produk lengkap (acuan fitur)
prisma/
  schema.prisma
  seed.ts
```

Logika bisnis (approval, aturan TOP, penomoran) ditulis sebagai fungsi/service terpisah dari komponen UI,
supaya bisa di-unit-test.

## Cara kerja yang diharapkan

- **Jelaskan rencana dulu sebelum menulis kode** untuk fitur baru atau perubahan besar, lalu tunggu persetujuan.
- Jika aturan bisnis ambigu atau SPEC.md bertentangan dengan CLAUDE.md, **tanya**, jangan mengarang.
- Tulis unit test untuk: transisi approval (termasuk tolak tanpa catatan → gagal), aturan TOP
  (0 / 2 / 3 repeat order), jalur Quotation rutin/khusus (batas 30 hari, 35%, 50%), dan keunikan penomoran.
- Perubahan skema DB lewat migration Prisma (`prisma migrate dev`), bukan edit manual DB.

## Perintah

Butuh Node ≥ 20 (dikembangkan dengan Node 22) dan Docker untuk PostgreSQL.

```bash
cp .env.example .env           # sekali saja
docker compose up -d           # PostgreSQL lokal
npm install
npm run db:migrate             # prisma migrate dev
npm run db:seed                # user dev, password: password123
npm run dev                    # http://localhost:3000

npm test                       # unit test (tanpa DB)
RUN_DB_TESTS=1 npm test        # + test integrasi penomoran (butuh DB)
npm run typecheck
npm run lint
```

Akun dev: `sss@`, `sss2@`, `leader.bisnis@`, `leader.ss@`, `cco@`, `ceo@`, `finance@`, `sales@`, `sales2@`, `ppic@`,
`supply.chain@`, `fat@`, `sr.fte@`, `fte@`, `deputy@greenchem.test`.
Customer mock untuk aturan TOP: C001 (0 order), C002 (2 order), C003 (3 order), C004 (5 order).
