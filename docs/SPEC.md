# Spesifikasi Sales Support Hub (prototipe)

> **Catatan repo:** dokumen ini berasal dari prototipe artifact (vanilla JS + localStorage) dan dipakai sebagai
> **acuan fitur**. Implementasi di repo ini (Next.js + PostgreSQL) mengikuti [CLAUDE.md](../CLAUDE.md), yang
> **menang bila bertentangan**. Perbedaan yang sudah diputuskan (Desember 2026):
> - **Istilah: "SPH" di dokumen ini = "Quotation" di aplikasi.** Dokumen ini sengaja tidak diubah karena sumber asli.
> - Penomoran: `QUO/YYYY/MM/NNNN` (bukan `<PREFIX>-YYMM-NNN` lewat `acquire()`).
> - SPH rutin: Leader Bisnis saja, **tanpa** sign-for Leader SS.
> - Kode peran di repo: `LEADER_BISNIS` (= LB), `LEADER_SS` (= LSS); peran lain ditambah saat modulnya dibangun.
> - Nama layar, model data koleksi, dan kontrak `window.claude.use()` di bawah adalah milik prototipe, bukan repo ini.

Sumber: 9 SOP Departemen Bisnis revisi 202609 (P-BIS-01 s.d. 09), whiteboard flowchart dengan 34 langkah prioritas otomatisasi (kotak oranye) dan 8 titik rekomendasi Duet, serta 10 formulir Excel tim. Dokumen fitur yang bisa diedit: https://claude.ai/artifact/PVvyowaiyqXraFUdms4pyV

## Peran (`ROLE`)
| Kode | Nama |
|---|---|
| SSS | Sales Support Specialist |
| LB | Leader Bisnis (SBP) |
| LSS | Leader / Head Sales Support |
| CCO / CEO | CCO / CEO |
| SALES | Sales (PE / TSE / BDM) |
| FIN | Finance / Accounting |
| OPS | Manager Operations |
| PPIC | PPIC |
| SC | Head of Supply Chain |
| FAT | Head FAT |
| CMO | Chief Marketing Officer |
| CBDO | Plt. PM / CBDO |
| LMT | Leader Marketing & Technical |
| GM | Plt. GM Plant |
| LOG | Logistik |

## Layar
- **Antrean tugas**: dokumen yang menunggu peran aktif, kotak ringkasan (tugas, menunggu approval, SPH disetujui, nilai), pengingat.
- **Approval saya**: daftar kiri, detail kanan, tombol Setuju / Kembalikan / Tolak (catatan wajib bila kembalikan/tolak). Alur & jejak audit berbentuk jalur kereta vertikal.
- **Buat SPH**: customer, PIC & cc; produk via pencarian → product family → variant → harga PL/liter otomatis dari database → kemasan (Pail 25 L, Drum 200 L, IBC 1000 L) → qty → initial price (PL × liter kemasan × qty) → diskon → final price; TOP; Franco/FOB dengan detail pengiriman dan recipient (nama perusahaan, nama PIC, telepon, alamat); panel Duet; Quotation Letter (F-P-BIS-01-01).
- **Semua SPH**, **Formulir** (per modul), **Pantau Min-Max**.
- **Top bar**: breadcrumb dan stepper alur dokumen yang sedang dibuka (mis. SSS » SBP » Head SS » CCO) dengan status selesai / sedang di sini / belum / dikembalikan.

## Aturan SPH
- Customer baru: CBD; TOP hanya setelah ≥ 3 repeat order (pengecualian ditandai).
- Alur approval `chain(s)`: SPH rutin → `['LB']` (LSS boleh sign-for bila LB di site). SPH Khusus (diskon > 35% atau alasan khusus lain) → `['LB','LSS','CCO']`, ditambah `CEO` bila diskon > 50%.
- Credit limit terpakai setelah SPH ditampilkan; lewat limit memicu saran pengajuan kenaikan.

## Formulir (`F`, urutan `FORDER`)
| Kode | Nomor dokumen | Prefix | Judul | SOP | Diisi oleh | Alur approval |
|---|---|---|---|---|---|---|
| 03-01 | F-P-BIS-03-01 | PKS | Proposal Kerjasama | P-BIS-03 | SALES | LMT → LB → SSS |
| 06-01 | F-P-BIS-06-01 | REG | Pendaftaran Data Customer (OCR NIB/NPWP) | P-BIS-06 | SSS, LSS | FIN (+ OPS bila TOP bukan Cash Basic) |
| 06-02 | F-P-BIS-06-02 | CL | Pengajuan Batas Kredit | P-BIS-06 | SALES | LB → LSS → FIN |
| VR | usulan baru | VR | Permintaan Dokumen Vendor Registration | P-BIS-06 | SALES, SSS | LSS → SSS |
| 01-10 | F-KB-BIS-01-10 | PCL | List Penerima Parcel | KB-BIS-01 | SALES, LSS | LB |
| PO | P-BIS-04 | POA | Penerimaan Purchase Order (OCR PO, cek vs SPH, credit limit otomatis) | P-BIS-04 | SSS | LSS |
| 07-01 | F-P-BIS-07-01 | PPB | Permintaan Persiapan / Pengiriman Barang | P-BIS-07 | SALES | SSS → PPIC; tanpa bukti PR: SSS → LB → CCO → PPIC |
| DLV | P-BIS-05 | DLV | Monitoring Pengiriman (dibuat sistem dari PO final) | P-BIS-05 | sistem | SSS → LOG → SSS → LOG → SSS |
| 08-01 | F-P-BIS-08-01 | MM | Permintaan Stock Produk Jadi (Min-Max) | P-BIS-08 | SALES | LSS → LB → FIN → PPIC |
| 08-02 | F-P-BIS-08-02 | PPR | Peminjaman, Penarikan, Repacking | P-BIS-08 | LSS | LB → SC → FAT → PPIC |
| 01-03 | F-KB-BIS-01-03 | MON | Monitoring Min-Max Stock WH Customer | KB-BIS-01 | SALES | LB |
| 09-01 | F-P-BIS-09-01 | VIS | Permintaan Kunjungan Pelanggan (GM wajib bila < H-14) | P-BIS-09 | SALES | LB → LMT → GM |
| 09-03 | F-P-BIS-09-03 | LHK | Laporan Hasil Kunjungan (draf MOM oleh AI) | P-BIS-09 | SALES | LB → LMT → LSS |
| 12-02 | F-P-BIS-12-02 | DT | Permintaan Dukungan Teknis Produk Maintenance | P-BIS-12 | LB | CMO → CBDO |
| 12-03 | F-P-BIS-12-03 | TRL | Daftar Hadir & Hasil Trial Produk Maintenance | P-BIS-12 | SALES, LB | LB |

Bagian formulir bisa diisi peran tertentu pada langkah tertentu (`fill`, `at`). Hook: `prefill`, `derive`, `panel`, `canApprove`, `finalSync`, `onSubmit`, `onFinal`, `outputs`, `ai`, `ocr`. Formulir buatan sistem lewat `sysCreate`.

## Status dokumen
`draf` → `menunggu` (langkah `step` dari `chain`) → `disetujui` / `selesai` (lalu `terkirim` untuk SPH); cabang `dikembalikan` (kembali ke pembuat) dan `ditolak`. Penomoran `<PREFIX>-YYMM-NNN` lewat `meta/counter-<PREFIX>` dengan kunci `acquire()`.

## Duet (AI): 8 titik
1. P-BIS-01: rekomendasi TOP & diskon dari riwayat bayar dan jumlah RO
2. P-BIS-02: cek margin & riwayat diskon sebelum CCO/CEO
3. P-BIS-06: usulan nilai limit dari histori bayar & AR
4. P-BIS-04: limit mentok → draf pengajuan + usulan limit baru
5. P-BIS-04: tandai PO yang TOP/harganya beda dari SPH atau TOP terlalu lama
6. P-BIS-07: ingatkan barang disiapkan yang lama belum ada PO
7. P-BIS-05: prediksi telat, usulkan tanggal baru
8. P-BIS-08: tandai stok tak bergerak & customer bayar macet

## Model data (koleksi)
- `customers/{id}`: name, repeatOrders, creditLimit, outstanding, avgDaysLate, lastDiscount, …
- `products/{id}`: family, variant, pl (harga PL per liter), …
- `sph/{id}`: customerId, items[{family, variant, pl, kemasan, qty, diskon}], top, ship (franco/fob + recipient), status, chain, step, number, duet, audit[], createdAt, updatedAt
- `forms/{id}`: code, data, number, status, chain, step, createdRole, createdBy, audit[], …
- `mmtrack/{id}`: pemantauan min-max per customer/produk
- `meta/counter-<PREFIX>`: penghitung nomor

## Desain
Inter; sidebar hijau tua GCI (`#0B2B24`) dengan menu berkelompok (Kerja saya, Dokumen, Pemantauan) dan kartu peran aktif; top bar putih dengan breadcrumb dan stepper; kanvas abu-abu muda; kartu putih border tipis; indigo khusus Duet; status sebagai pill bertitik. Mendukung mode gelap (`light-dark()`) dan HP (menu jadi tab horizontal).
