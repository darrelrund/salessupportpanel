# CLAUDE.md — Sales Support Hub

Panduan untuk Claude Code saat bekerja di repo ini. Baca seluruh file ini sebelum menulis kode.

## Ringkasan proyek

**Sales Support Hub** adalah web app internal PT Green Chemicals Indonesia (GCI) untuk alur kerja Sales ↔ Sales
Support (SS): pengajuan dokumen (mis. Surat Penawaran Harga / SPH), antrean tugas, dan approval berjenjang.
Data master (customer, produk, riwayat order) berasal dari **Odoo**. Di Fase 1, data itu masih mock
dan diakses lewat adapter.

**Spesifikasi produk lengkap** ada di [docs/SPEC.md](docs/SPEC.md) (dari prototipe artifact, berdasarkan SOP
Departemen Bisnis revisi 202609). Repo ini memakai SPEC.md sebagai acuan fitur, tetapi **aturan di CLAUDE.md
menang** bila bertentangan (mis. format nomor dan jalur approval SPH di bawah). Prototipe itu sendiri (vanilla JS,
localStorage) hanya referensi UI dan tidak dipakai sebagai kode.

## Stack

- **Next.js** (App Router) + **TypeScript** (mode `strict`)
- **PostgreSQL** + **Prisma** ORM
- Validasi input: **Zod**, dipakai bersama di form (client) dan server action / route handler
- Bahasa UI: **Bahasa Indonesia**. Nama kode (variabel, fungsi, tabel) dalam **bahasa Inggris**.

## Peran pengguna

| Peran (enum)      | Label UI      | Tugas utama                                             |
|-------------------|---------------|---------------------------------------------------------|
| `SALES`           | Sales         | PE / TSE / BDM. Formulir permintaan (fase berikutnya)   |
| `SSS`             | SSS           | Sales Support Specialist: membuat & mengajukan SPH      |
| `LEADER_SS`       | Leader SS     | Leader / Head Sales Support. Approver SPH khusus        |
| `LEADER_BISNIS`   | Leader Bisnis | SBP. Approver semua SPH                                 |
| `CCO`             | CCO           | Approver SPH khusus                                     |
| `CEO`             | CEO           | Approver SPH dengan diskon > 50%                        |

Peran lain di SPEC.md (Finance, PPIC, Logistik, dst.) ditambahkan saat modulnya dibangun.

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

### Modul Penawaran (SPH)
- SPH **dibuat dan diajukan oleh SSS**.
- **Jalur approval** (dihitung di server, `src/modules/quotation/rules.ts`):
  - **SPH rutin** → **Leader Bisnis**. Tampil di UI sebagai SSS (pengaju) → Leader Bisnis.
  - **SPH khusus** → **Leader Bisnis → Leader SS → CCO**, ditambah **CEO** bila ada diskon **> 50%**.
  - SPH khusus bila: masa berlaku **> 30 hari**, ada diskon **> 35%**, atau jenis penawaran khusus
    (Kontrak, Consignment, Project coating, Template customer).
  - Tidak ada sign-for / wakil approver.
- **TOP (Term of Payment):** pilihan CBD, 14, 30, 45 hari.
  - Standar: customer dengan **< 3 repeat order** memakai **CBD**.
  - TOP kredit untuk customer < 3 repeat order **boleh dipilih tetapi ditandai "TOP di luar standar"**
    (`topException`). Leader Bisnis yang memutuskan saat approval. Sistem tidak memblokir, tidak menyetujui sendiri.
  - **Repeat order** = sales order Odoo berstatus `confirmed` atau `done`, dihitung sepanjang waktu
    (via `OdooAdapter`). Order `draft`/`cancelled` tidak dihitung.
  - Tanda TOP dan alasan SPH khusus dihitung ulang di **server** saat simpan dan saat diajukan.
- Harga per item: harga satuan (default list price Odoo) × (1 − diskon %) = harga net; subtotal = qty × harga net.

### Penomoran dokumen
- Nomor dokumen dibuat **otomatis oleh server**, unik, dan tidak boleh bentrok saat ada request bersamaan
  (gunakan counter di DB dalam transaksi / row lock, jangan `MAX()+1`).
- Format: `SPH/{YYYY}/{MM}/{seq 4 digit}`, mis. `SPH/2026/12/0001`. Sequence reset per bulan.
  Format ini juga dipakai untuk jenis dokumen lain (`{PREFIX}/{YYYY}/{MM}/{seq}`), bukan format `SPH-2612-001`
  dari prototipe.
- Nomor diberikan saat dokumen **disubmit** (draft belum punya nomor).
- Nomor tidak pernah di-reuse, termasuk untuk dokumen yang ditolak.

### Audit log
- Catat: siapa, kapan, aksi, entitas + id, status sebelum → sesudah, catatan.
- Audit log **append-only**: tidak ada update/delete dari aplikasi.

## Integrasi Odoo

- Semua akses data Odoo lewat interface `OdooAdapter` (customer, produk, riwayat order).
- Fase 1: implementasi `MockOdooAdapter` dengan data mock (mis. customer baru, customer dengan 1–2 order,
  dan customer dengan ≥ 3 order, supaya aturan TOP bisa dites).
- Kode bisnis **tidak boleh** bergantung langsung pada implementasi mock. Pilih implementasi lewat env/config
  supaya nanti bisa diganti ke adapter Odoo asli (XML-RPC/JSON-RPC) tanpa mengubah logika bisnis.

## Ruang lingkup Fase 1

1. Login sederhana + peran di atas (seed user per peran untuk development)
2. Antrean tugas per pengguna (dokumen yang menunggu aksi pengguna tersebut)
3. Approval engine (Setujui / Tolak / Kembalikan) dengan jalur per dokumen
4. Penomoran dokumen otomatis + audit log
5. Modul Penawaran: form SPH + diskon + aturan TOP + SPH rutin/khusus
6. `OdooAdapter` dengan data mock

## Roadmap (jangan dibangun tanpa diminta)

Tujuan akhir platform: mengotomasi pekerjaan Sales Support. Fitur berikut **di luar Fase 1**, tetapi
arsitektur Fase 1 harus memudahkan penambahannya:

Urutan detail dan isi tiap fitur ada di [docs/SPEC.md](docs/SPEC.md). Garis besar:

- **Fase 2:** Quotation Letter (F-P-BIS-01-01) + PDF; notifikasi email/WA + reminder tugas tertahan;
  mesin formulir deklaratif untuk 15 formulir P-BIS / KB-BIS beserta peran tambahan.
- **Fase 3:** Penerimaan PO (cek PO vs SPH, credit limit, draf SO) dan Monitoring Pengiriman;
  OCR (NIB/NPWP, PO) untuk auto-fill; Duet (AI) untuk rekomendasi; adapter Odoo asli.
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
    numbering/         # generator nomor dokumen
    audit/             # pencatatan audit log
    odoo/              # OdooAdapter interface + MockOdooAdapter
  modules/
    quotation/         # SPH: schema Zod, aturan TOP & jalur (rules.ts), service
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
  (0 / 2 / 3 repeat order), jalur SPH rutin/khusus (batas 30 hari, 35%, 50%), dan keunikan penomoran.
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

Akun dev: `sss@`, `sss2@`, `leader.bisnis@`, `leader.ss@`, `cco@`, `ceo@`, `sales@greenchem.test`.
Customer mock untuk aturan TOP: C001 (0 order), C002 (2 order), C003 (3 order), C004 (5 order).
