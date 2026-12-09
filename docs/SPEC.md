# Spesifikasi Fitur Sales Support Hub (Prototipe)

> **Catatan repo:** dokumen ini adalah salinan markdown dari "Spesifikasi Fitur Sales Support Hub (Prototipe)"
> (2 Des 2026), acuan fitur prototipe artifact (vanilla JS + localStorage). Implementasi di repo ini (Next.js +
> PostgreSQL) mengikuti [CLAUDE.md](../CLAUDE.md), yang **menang bila bertentangan**. Kolom "Status" di bawah adalah
> status di **prototipe**, bukan di repo ini. Keputusan untuk repo (8 Des 2026):
> - **Istilah: "SPH" di dokumen ini = "Quotation" di aplikasi.** Teks sumber sengaja tidak diubah.
> - **Penomoran:** `QUO/YYYY/MM/NNNN` (bukan `SPH-YYMM-NNN`), diberikan saat diajukan.
> - **Sign-for:** Leader SS boleh menindak langkah Leader Bisnis pada Quotation **rutin** (tercatat sebagai sign-for).
>   Tidak berlaku untuk Quotation khusus.
> - **Jalur Pendaftaran Customer tetap Leader SS → Finance** (tanpa Manager Operations).
> - **Duet (AI): Fase 3.** OCR pendaftaran memakai Tesseract / pdf.js di browser, bukan Claude.
> - **Tidak ada aksi otomatis yang memutuskan.** "Dibuat otomatis" = draf / pengingat yang disiapkan sistem lalu diklik
>   personel. Arsip tetap klik manual (bukan arsip otomatis ke DMS).
> - **Tahap B (formulir PCL, MON, PPB, MM, PPR, DT, Laporan Hasil Trial) sudah dibangun** sebagai formulir online
>   (`/forms`). Field disusun dari SOP lalu direview user; aturan H-3 / H+7 hanya menandai. Detail di CLAUDE.md.
>   Alur otomatis tambahan (Tahap C) menyusul dengan rencana tersendiri.
> - Kode peran di repo: `LEADER_BISNIS` (LB / SBP), `LEADER_SS` (LSS / Head SS); peran lain ditambah saat modulnya dibangun.

## Cara memakai dokumen ini (prototipe)

Dokumen ini adalah sumber acuan untuk prototipe live dan mockup kanvas. Ubah teksnya langsung, lalu minta Claude
menyinkronkan; hanya baris yang berubah yang akan diterapkan.

1. Ubah teks fitur, aturan, atau langkah langsung di tabel dan daftar.
2. Ubah kolom Status pada baris yang Anda ubah: **Ubah** (fitur lama diganti), **Baru** (fitur tambahan), atau **Hapus**.
3. Tambah baris baru di tabel yang sesuai bila ingin fitur baru.
4. Kirim pesan "sinkronkan dokumen spesifikasi ke prototipe" di chat. Claude membaca baris berstatus Ubah, Baru, dan
   Hapus, memperbarui prototipe (dan mockup bila diminta), lalu mengembalikan statusnya menjadi Sudah ada.

## Peran pengguna

Lima peran ada di prototipe; peran dipilih manual di kiri bawah layar (versi produksi: dari login SSO).

| Peran | Yang bisa dilakukan |
|---|---|
| Sales Support Specialist (SSS) | Membuat, menyimpan, dan mengajukan SPH; meminta rekomendasi Duet; memperbaiki SPH yang dikembalikan; menandai SPH terkirim ke customer |
| Leader Bisnis (LB) | Menyetujui, mengembalikan, atau menolak SPH pada langkah LB (rutin dan khusus) |
| Leader Sales Support (LSS) | Mereview SPH Khusus; sign-for LB untuk SPH rutin saat LB di site |
| CCO | Menyetujui SPH Khusus |
| CEO | Menyetujui SPH dengan diskon di atas 50% |

## Alur langkah SPH

SPH berpindah dari draf sampai terkirim lewat 8 langkah; setiap perpindahan status ditekan oleh personil.

1. SSS membuka Buat SPH, memilih customer, lalu mengisi PIC, franco, produk, TOP, delivery time, dan validity.
   - Sistem menampilkan total nilai, jalur approval, dan peringatan (TOP di luar standar, credit limit di atas 90%).
2. SSS (opsional) menekan Minta rekomendasi dan memutuskan sendiri apakah memakai saran TOP dari Duet.
3. SSS menekan Simpan draf (bisa dilanjutkan nanti dari Antrean tugas) atau Ajukan approval.
4. Sistem memberi nomor SPH (SPH-YYMM-NNN), menyusun jalur approval, dan menaruh SPH di antrean approver pertama.
5. Approver membuka Approval saya, membaca detail, rekomendasi Duet yang dilihat SSS, dan jejak audit, lalu memilih:
   - **Setujui:** lanjut ke approver berikutnya; bila langkah terakhir, status menjadi disetujui.
   - **Kembalikan ke SSS** (catatan wajib): status dikembalikan, SSS memperbaiki lalu mengajukan ulang dari langkah 1 jalur.
   - **Tolak** (catatan wajib): status ditolak, alur selesai.
6. Sistem mengulang langkah 5 untuk setiap approver di jalur (LB → Leader SS → CCO → CEO sesuai aturan).
7. SSS melihat SPH disetujui di Antrean tugas dan mengirimkannya ke customer.
8. SSS menekan Tandai terkirim; status menjadi terkirim dan tercatat di audit.

## Layar: Antrean tugas

Daftar kerja yang tersusun otomatis dari status SPH, berbeda untuk tiap peran.

| Fitur | Perilaku | Status |
|---|---|---|
| Antrean per peran | SSS melihat SPH draf, dikembalikan, dan disetujui; approver melihat SPH yang sedang menunggu perannya | Sudah ada |
| Badge jumlah tugas | Angka di menu Antrean tugas dan Approval saya, diperbarui langsung | Sudah ada |
| Aksi per baris | SSS: Lanjutkan / Perbaiki / Tandai terkirim; approver: Tinjau | Sudah ada |
| Label SPH Khusus | Tanda "Khusus" di samping nomor bila memenuhi kriteria khusus | Sudah ada |
| Kolom ringkas | Nomor SPH, customer, nilai (Rp), status, waktu diperbarui | Sudah ada |
| Halaman Semua SPH | Semua dokumen dengan status terakhirnya, urut terbaru; tombol Detail | Sudah ada |

## Layar: Buat SPH

Form untuk SSS; aturan TOP, SPH Khusus, dan jalur approval dihitung langsung saat mengisi.

| Fitur | Perilaku | Status |
|---|---|---|
| Pilih customer | Dropdown customer; menampilkan jumlah repeat order dan credit limit | Sudah ada |
| PIC & franco | Email PIC (dan cc). Pengiriman: pilih Franco atau FOB. **Franco:** nama perusahaan recipient\*, nama PIC recipient\*, telepon recipient\*, alamat lengkap\*, kota\*, provinsi, kode pos, catatan pengiriman. **FOB:** titik serah\*, nama perusahaan recipient (pengambil)\*, nama PIC recipient\*, telepon, catatan. Field bertanda \* wajib sebelum diajukan; ditampilkan juga di layar approval | Sudah ada |
| Baris produk | Per baris: search bar produk → product family → product variant → Harga PL per liter (otomatis dari database produk) → kemasan (Pail, Drum, IBC) → qty → initial price → diskon % → final price; tambah dan hapus baris | Sudah ada |
| Total nilai | Jumlah semua baris: final price × qty | Sudah ada |
| TOP otomatis | Default CBD bila customer < 3 repeat order, 30 hari bila ≥ 3; bisa diubah | Sudah ada |
| Peringatan TOP | Bila TOP bukan CBD untuk customer < 3 repeat order: ditandai untuk persetujuan LB | Sudah ada |
| Peringatan credit limit | Muncul bila piutang + nilai SPH di atas 90% limit | Sudah ada |
| Delivery time & validity | Isian bebas; validity dalam hari | Sudah ada |
| Jenis penawaran khusus | Centang: kontrak, consignment, project coating, template customer | Sudah ada |
| Jalur approval | Ditampilkan otomatis dari aturan (lihat Aturan bisnis) | Sudah ada |
| Simpan draf | Menyimpan tanpa nomor; bisa dilanjutkan dari Antrean tugas | Sudah ada |
| Ajukan approval | Memberi nomor SPH dan mengirim ke approver pertama; minimal satu produk terisi | Sudah ada |

## Rekomendasi Duet

Panel AI di samping form SPH; memanggil Claude dan hanya memberi saran, tidak pernah mengubah data sendiri.
*(Repo: Fase 3.)*

| Fitur | Perilaku | Status |
|---|---|---|
| Tombol Minta rekomendasi | Mengirim data customer (repeat order, limit, piutang, rata-rata telat bayar, diskon terakhir) dan draf SPH ke Claude | Sudah ada |
| Saran TOP | Satu pilihan TOP + alasan 1–2 kalimat dengan angka yang dipakai | Sudah ada |
| Tombol Pakai saran TOP | Mengganti TOP di form hanya bila ditekan SSS | Sudah ada |
| Risiko kredit | Rendah / sedang / tinggi + catatan credit limit setelah SPH ini | Sudah ada |
| Catatan diskon | Perbandingan dengan diskon SPH terakhir dan aturan approval | Sudah ada |
| Label Draf AI | Semua keluaran Duet bertanda Draf AI dan berwarna ungu | Sudah ada |
| Rekomendasi ikut tersimpan | Saran yang dilihat SSS disimpan di SPH dan ditampilkan ke approver | Sudah ada |

## Layar: Approval saya

Tempat approver memutuskan; tidak ada approve otomatis maupun approve massal.

| Fitur | Perilaku | Status |
|---|---|---|
| Daftar menunggu keputusan | SPH yang sedang di langkah peran saya, dengan customer dan waktu | Sudah ada |
| Ringkasan SPH | Nilai, TOP (ditandai bila di luar standar), validity, jalur approval | Sudah ada |
| Peringatan khusus & kredit | Alasan SPH Khusus dan persentase credit limit terpakai | Sudah ada |
| Tabel produk | Produk, kemasan, qty, harga, diskon | Sudah ada |
| Yang dilihat SSS dari Duet | Rekomendasi yang tersimpan saat pengajuan, bertanda Draf AI | Sudah ada |
| Setujui | Lanjut ke approver berikutnya; di langkah terakhir status menjadi disetujui | Sudah ada |
| Kembalikan ke SSS | Catatan wajib; status dikembalikan, SSS memperbaiki dan mengajukan ulang | Sudah ada |
| Tolak | Catatan wajib; status ditolak | Sudah ada |
| Sign-for LB | Leader SS bisa menyetujui langkah LB pada SPH rutin; tercatat sebagai sign-for | Sudah ada |
| Jejak audit | Waktu, aksi, nama, peran, dan catatan setiap langkah | Sudah ada |

## Aturan bisnis

Angka dan aturan ini dijalankan oleh sistem; mengubahnya di sini akan mengubah perilaku prototipe.

| Aturan | Nilai saat ini | Sumber SOP | Status |
|---|---|---|---|
| Harga PL per liter | Diambil otomatis dari database produk (per family + variant); disimpan di SPH saat diisi | Usulan | Sudah ada |
| Isi kemasan | Pail 25 L, Drum 200 L, IBC 1.000 L | Usulan | Sudah ada |
| Initial price | Harga PL per liter × isi kemasan | Usulan | Sudah ada |
| Final price | Initial price × (1 − diskon) | Usulan | Sudah ada |
| TOP customer baru | CBD bila repeat order < 3 | P-BIS-01 6.3 | Sudah ada |
| TOP setelah repeat order | Default 30 hari bila repeat order ≥ 3 | P-BIS-01 6.3 | Sudah ada |
| Kriteria SPH Khusus | Validity > 30 hari, diskon > 35%, kontrak, consignment, project coating, template customer | P-BIS-02 bab 4 | Sudah ada |
| Jalur SPH rutin | Leader Bisnis (sign-for Leader SS) | P-BIS-01 bab 5 | Sudah ada |
| Jalur SPH Khusus | Leader Bisnis → Leader SS → CCO | P-BIS-02 6.4 | Sudah ada |
| Diskon > 50% | Tambah CEO di akhir jalur | P-BIS-02 6.4 | Sudah ada |
| Peringatan credit limit | Piutang + nilai SPH > 90% limit | Usulan (tidak ada di SOP) | Sudah ada |
| Nomor SPH | SPH-YYMM-NNN, berurutan, diberikan saat diajukan *(repo: `QUO/YYYY/MM/NNNN`)* | Usulan (SOP tidak mengatur nomor SPH) | Sudah ada |
| Catatan wajib | Saat Kembalikan dan Tolak | Prinsip desain | Sudah ada |
| Kirim ke customer | Manual oleh SSS setelah approval lengkap | P-BIS-01 6.5 | Sudah ada |

## Layar: Formulir

Sembilan form Excel berjalan sebagai form online dengan nomor otomatis, field wajib, tabel baris, dan approval manual
berurutan. Bagian bertanda peran (mis. "Diisi oleh Accounting") hanya bisa diisi approver itu saat gilirannya.

| Formulir | Diisi oleh | Alur approval | Status |
|---|---|---|---|
| F-P-BIS-06-01 Pendaftaran Data Customer (REG) | SSS, Leader SS | Finance (isi bagian Accounting) → Manager Operations bila TOP *(repo: Leader SS → Finance)* | Sudah ada |
| F-P-BIS-06-02 Pengajuan Credit Limit (CL) | Sales | Leader Bisnis → Leader SS → Finance | Sudah ada |
| F-KB-BIS-01-10 List Penerima Parcel (PCL) | Sales, Leader SS | Leader Bisnis | Sudah ada |
| F-P-BIS-07-01 Permintaan Persiapan / Pengiriman Barang (PPB) | Sales | SSS (isi due date) → PPIC; bila ada baris tanpa PR/RO: SSS → Leader Bisnis → CCO → PPIC | Sudah ada |
| F-P-BIS-08-01 Permintaan Stock Min Max (MM) | Sales | Head SS → Leader Bisnis → Finance → PPIC | Sudah ada |
| F-P-BIS-08-02 Peminjaman / Penarikan / Repacking (PPR) | Head SS | Leader Bisnis → Supply Chain (isi verifikasi) → FAT → PPIC | Sudah ada |
| F-KB-BIS-01-03 Monitoring Min Max Stock WH Customer (MON) | Sales | Leader Bisnis | Sudah ada |
| F-P-BIS-09-02 Permintaan Dukungan Teknis (DT) | Sales | Sr. FTE → FTE; dibutuhkan minimal H-3 | Sudah ada |
| F-P-BIS-09-04 Laporan Hasil Trial | Sales / FTE | SBP → Deputy; minimal H+7 | Sudah ada |
| F-P-BIS-01-01 Quotation Letter | Otomatis dari SPH | Pratinjau surat dengan VAT 11%, currency, additional term, rekening, Created / Approved by | Sudah ada |

**OCR pendaftaran customer:** unggah foto/PDF NIB, NPWP, SPPKP → Claude mengusulkan nama perusahaan, NIB, NPWP, SPPKP,
alamat billing, telepon, email → pengaju memilih isian yang dipakai → isian bertanda OCR (terlihat juga oleh approver)
→ wajib centang "sudah dicocokkan dengan dokumen asli" sebelum diajukan; jejak audit mencatat nama file dan jumlah
isian dari OCR. *(Repo: OCR Tesseract / pdf.js di browser.)*

Asumsi: SBP di form = Leader Bisnis, Head SS = Leader Sales Support. Tanda tangan basah diganti klik approval yang
tercatat di audit.

## Alur otomatis tambahan (simulasi tanpa Odoo)

*(Repo: Tahap C. "Otomatis" = draf / pengingat yang disiapkan sistem; keputusan dan pengiriman tetap diklik personel.)*

| Alur | Yang otomatis | Status |
|---|---|---|
| Penerimaan PO (P-BIS-04) | Baca PDF/foto PO dengan Claude; cek PO vs SPH (TOP, harga, kemasan, customer); nomor SO (simulasi Odoo); delivery date = tanggal PO + 7 hari kerja; bila melewati credit limit: Form Credit Limit dibuat otomatis untuk Sales dan SO tertahan; output PO berstempel dan versi PPIC tanpa nilai | Sudah ada |
| Monitoring Pengiriman (P-BIS-05) | Dibuat otomatis saat SO disetujui; 5 langkah SSS ↔ Logistik; peringatan H-1 / H-3 data driver dan jadwal melewati delivery date | Sudah ada |
| Kunjungan (P-BIS-09) | Cek H-14; agenda, materi, checklist Plant per approver; pengingat H-10, H-2, H+1 di antrean; Duet menyusun MOM dari catatan mentah | Sudah ada |
| Proposal Kerjasama (P-BIS-03) | Nomor surat otomatis pengganti logbook s.id; surat pengantar dengan stempel digital | Sudah ada |
| Dokumen vendor registration (P-BIS-06) | Paket dokumen legal GCI tinggal dicentang | Sudah ada |
| PPB (P-BIS-07) | Due date otomatis 7 hari kerja; pengingat "tanya rilis PO" setelah 7 hari | Sudah ada |
| Pantau Min-Max (P-BIS-08) | Umur stok, status Waspada (> 120 hari) / Deadstock (> 180 hari), tanda bayar macet, tombol stop pemenuhan dan form penarikan terisi otomatis | Sudah ada |
| Arsip | Semua dokumen selesai diarsipkan otomatis ke DMS (simulasi) dan tercatat di audit *(repo: arsip klik manual)* | Sudah ada |

Angka contoh yang perlu dikonfirmasi: standar waktu pengiriman 7 hari kerja, usulan limit = piutang + PO + 20%, ambang
bayar macet 30 hari.

## Belum ada di prototipe

Fitur dari desain sistem yang belum dibangun; ubah Status ke Baru untuk meminta dibangun di prototipe.

| Fitur | Perilaku yang direncanakan | Modul | Status |
|---|---|---|---|
| Cek PO vs SPH | Claude membaca PDF PO dan menandai selisih harga, qty, kemasan, TOP, franco | Order | — |
| Draf Sales Order | SO dibuat sebagai draf setelah SSS mencentang hasil cek; approval Leader SS | Order | — |
| Pengajuan credit limit | Tugas terbuka otomatis saat PO melewati limit; usulan nilai limit dari Duet; approval LB lalu Finance | Customer & Kredit | — |
| Pendaftaran customer | Form online untuk NIB, NPWP, SPPKP, alamat; cek kelengkapan | Customer & Kredit | — |
| Timer SLA | Batas balas 2 jam / besok 08.00 dihitung otomatis, eskalasi ke Leader SS | Semua | — |
| Draf email STD-BIS | Email penerimaan dan penawaran terisi otomatis, dikirim dengan klik | Penawaran | — |
| Monitoring pengiriman | Data driver, peringatan terlambat, konfirmasi DO | Pengiriman | — |
| Stok min-max | Usulan min-max, pantau dead stock, tahan bila bayar macet | Stok Min-Max | — |
| Kunjungan pelanggan | Form, approval berurutan (GM Plant bila < H-14), draf MOM | Kunjungan | — |
