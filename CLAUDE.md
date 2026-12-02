# CLAUDE.md — Sales Support Hub

Panduan untuk Claude Code saat bekerja di repo ini. Baca seluruh file ini sebelum menulis kode.

## Ringkasan proyek

**Sales Support Hub** adalah web app internal Greenchem untuk alur kerja Sales ↔ Sales Support (SS):
pengajuan dokumen (mis. Surat Penawaran Harga / SPH), antrean tugas, dan approval berjenjang.
Data master (customer, produk, riwayat order) berasal dari **Odoo**. Di Fase 1, data itu masih mock
dan diakses lewat adapter.

## Stack

- **Next.js** (App Router) + **TypeScript** (mode `strict`)
- **PostgreSQL** + **Prisma** ORM
- Validasi input: **Zod**, dipakai bersama di form (client) dan server action / route handler
- Bahasa UI: **Bahasa Indonesia**. Nama kode (variabel, fungsi, tabel) dalam **bahasa Inggris**.

## Peran pengguna

| Peran (enum)      | Label UI      | Tugas utama                                             |
|-------------------|---------------|---------------------------------------------------------|
| `SALES`           | Sales         | Membuat & mengajukan dokumen (mis. SPH)                 |
| `SSS`             | SSS           | Sales Support Staff: memproses/memverifikasi pengajuan  |
| `LEADER_SS`       | Leader SS     | Approver di sisi Sales Support                          |
| `LEADER_BISNIS`   | Leader Bisnis | Approver bisnis (mis. approval akhir SPH)               |

Otorisasi selalu dicek di **server**. Menyembunyikan tombol di UI tidak cukup.

## Aturan bisnis (WAJIB, jangan dilanggar)

### Approval engine
- Aksi yang tersedia hanya: **Setujui** (`APPROVE`), **Tolak** (`REJECT`), **Kembalikan** (`RETURN`, dikirim
  balik ke pengaju untuk direvisi).
- **Catatan wajib saat Tolak dan Kembalikan.** Validasi di server: tolak request jika catatan kosong atau hanya spasi.
- **TIDAK ADA auto-approve** dalam bentuk apa pun: tidak ada timeout, bypass, approval otomatis karena
  pengaju = approver, atau skip step. Setiap step harus disetujui manual oleh pengguna dengan peran yang tepat.
- Pengaju tidak boleh menyetujui dokumennya sendiri.
- Alur approval didefinisikan per jenis dokumen (konfigurasi step + peran approver), bukan di-hardcode di UI.
- Setiap transisi status dicatat di audit log.

### Modul Penawaran (SPH)
- **TOP (Term of Payment):**
  - Customer **baru** → wajib **CBD** (Cash Before Delivery).
  - TOP kredit (**14 / 30 / 45 hari**) baru boleh dipilih jika customer sudah punya **≥ 3 repeat order**.
  - **Repeat order** = sales order Odoo berstatus `confirmed` atau `done`, dihitung sepanjang waktu
    (via `OdooAdapter`). Order `draft`/`cancelled` tidak dihitung.
  - Aturan ini divalidasi di **server**, bukan hanya di form.
- SPH memerlukan **approval Leader Bisnis**.

### Penomoran dokumen
- Nomor dokumen dibuat **otomatis oleh server**, unik, dan tidak boleh bentrok saat ada request bersamaan
  (gunakan counter di DB dalam transaksi / row lock, jangan `MAX()+1`).
- Format: `SPH/{YYYY}/{MM}/{seq 4 digit}`, mis. `SPH/2026/12/0001`. Sequence reset per bulan.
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

1. Login sederhana + 4 peran di atas (seed user per peran untuk development)
2. Antrean tugas per pengguna (dokumen yang menunggu aksi pengguna tersebut)
3. Approval engine (Setujui / Tolak / Kembalikan)
4. Penomoran dokumen otomatis + audit log
5. Modul Penawaran: form SPH + aturan TOP + approval Leader Bisnis
6. `OdooAdapter` dengan data mock

Alur approval SPH: **SSS** (verifikasi) → **Leader Bisnis** (approval akhir).

## Roadmap (jangan dibangun tanpa diminta)

Tujuan akhir platform: mengotomasi pekerjaan Sales Support. Fitur berikut **di luar Fase 1**, tetapi
arsitektur Fase 1 harus memudahkan penambahannya:

- **Fase 2:** notifikasi email/WA saat ada tugas baru + reminder untuk tugas yang tertahan; generate PDF SPH.
- **Fase 3:** OCR untuk auto-fill dokumen (mis. dari PO customer); adapter Odoo asli.
- Belum dijadwalkan: modul dokumen lain, laporan/dashboard, SSO.

Notifikasi dan OCR hanya membantu mengisi/mengingatkan. Keduanya **tidak boleh** mengambil keputusan approval.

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
    quotation/         # SPH: schema Zod, aturan TOP, service
prisma/
  schema.prisma
  seed.ts
```

Logika bisnis (approval, aturan TOP, penomoran) ditulis sebagai fungsi/service terpisah dari komponen UI,
supaya bisa di-unit-test.

## Cara kerja yang diharapkan

- **Jelaskan rencana dulu sebelum menulis kode** untuk fitur baru atau perubahan besar, lalu tunggu persetujuan.
- Jika aturan bisnis ambigu (lihat TODO di atas), **tanya**, jangan mengarang.
- Tulis unit test untuk: transisi approval (termasuk tolak tanpa catatan → gagal), aturan TOP
  (0 / 2 / 3 repeat order), dan keunikan penomoran.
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

Akun dev: `sales@`, `sales2@`, `sss@`, `leader.ss@`, `leader.bisnis@greenchem.test`.
Customer mock untuk aturan TOP: C001 (0 order), C002 (2 order), C003 (3 order), C004 (5 order).
