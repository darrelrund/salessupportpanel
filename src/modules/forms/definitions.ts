import type { DocumentType, Role } from "@prisma/client";
import { daysBetween, isEmpty, num, str, type FieldDef, type FormData, type FormDef, type FormFlag, type Row } from "@/lib/forms";
import { todayIsoJakarta } from "@/lib/format";
import { addWorkingHours, WORK_HOURS_PER_DAY } from "@/lib/sla";

/**
 * Definisi 7 formulir Tahap B (spesifikasi prototipe "Layar: Formulir", draf field dari SOP yang direview user,
 * Desember 2026). Field bertanda "(usulan)" di komentar tidak disebut di spesifikasi.
 * Tanda (flags) hanya menandai; keputusan tetap di approver.
 */

type Data = Pick<FormData, "fields" | "tables"> & { lookup?: FormData["lookup"] };

const customerName = (d: Data, key = "customerId") => {
  const id = str(d.fields[key]);
  return d.lookup?.customers[id]?.name ?? id;
};
const productName = (d: Data, id: unknown) => d.lookup?.products[str(id)]?.name ?? str(id);
const rows = (d: Data, key: string): Row[] => d.tables[key] ?? [];
const submittedIso = (ctx: { submittedAt: Date | null; now: Date }) => todayIsoJakarta(ctx.submittedAt ?? ctx.now);

const customer = (required = true): FieldDef => ({ key: "customerId", label: "Customer", type: "customer", required, span: 2 });
const product: FieldDef = { key: "productId", label: "Produk", type: "product", required: true };
const packaging = (label = "Kemasan"): FieldDef => ({ key: "packaging", label, type: "packaging", required: true, productKey: "productId" });
const notes: FieldDef = { key: "notes", label: "Catatan", type: "textarea", span: 3 };

/** max ≥ min untuk tabel min-max. */
const minMaxGaps = (d: Data, table: string, label: string) =>
  rows(d, table).flatMap((r, i) => (!isEmpty(r.min) && !isEmpty(r.max) && num(r.max) < num(r.min) ? [`${label} baris ${i + 1}: max harus ≥ min`] : []));

const PARCEL: FormDef = {
  type: "PARCEL_LIST",
  code: "pcl",
  formNumber: "F-KB-BIS-01-10",
  title: "List Penerima Parcel",
  description: "Daftar penerima parcel hari raya untuk customer, disetujui Leader Bisnis.",
  sop: "KB-BIS-01",
  creatorRoles: ["SALES", "LEADER_SS"],
  chainLabel: "Leader Bisnis",
  fields: [
    { key: "occasion", label: "Acara", type: "select", options: ["Lebaran", "Natal", "Tahun Baru", "Lainnya"], required: true },
    { key: "year", label: "Tahun", type: "number", required: true, placeholder: "2027" },
    { key: "budgetPerParcel", label: "Anggaran per parcel (Rp)", type: "money" },
    notes,
  ],
  tables: [
    {
      key: "recipients",
      label: "Penerima",
      minRows: 1,
      columns: [
        { key: "customerId", label: "Customer (Odoo)", type: "customer" },
        { key: "recipientName", label: "Nama penerima", type: "text", required: true },
        { key: "position", label: "Jabatan", type: "text" },
        { key: "company", label: "Perusahaan", type: "text", required: true },
        { key: "address", label: "Alamat kirim", type: "text", required: true },
        { key: "phone", label: "Telepon", type: "text", required: true },
        { key: "value", label: "Nilai parcel (Rp)", type: "money", required: true },
        { key: "reason", label: "Alasan", type: "text" },
      ],
    },
  ],
  sections: [],
  chain: () => ["LEADER_BISNIS"],
  titleOf: (d) => `Parcel ${str(d.fields.occasion) || "-"} ${str(d.fields.year)}`.trim(),
  listColumns: [
    { label: "Penerima", value: (d) => String(rows(d, "recipients").length), num: true },
    {
      label: "Total nilai",
      value: (d) => `Rp ${rows(d, "recipients").reduce((s, r) => s + (num(r.value) || 0), 0).toLocaleString("id-ID")}`,
      num: true,
    },
  ],
};

const MONITORING: FormDef = {
  type: "MINMAX_MONITORING",
  code: "mon",
  formNumber: "F-KB-BIS-01-03",
  title: "Monitoring Min Max Stock WH Customer",
  description: "Pantauan stok produk GCI di gudang customer terhadap batas min-max.",
  sop: "KB-BIS-01",
  creatorRoles: ["SALES"],
  chainLabel: "Leader Bisnis",
  fields: [
    customer(),
    { key: "period", label: "Periode", type: "month", required: true },
    { key: "warehouse", label: "Lokasi gudang customer", type: "text", required: true, span: 2 },
    notes,
  ],
  tables: [
    {
      key: "stock",
      label: "Stok",
      minRows: 1,
      columns: [
        product,
        packaging(),
        { key: "min", label: "Min", type: "number", required: true },
        { key: "max", label: "Max", type: "number", required: true },
        { key: "stock", label: "Stok saat ini", type: "number", required: true },
        { key: "usagePerMonth", label: "Pemakaian / bulan", type: "number" },
        { key: "lastDelivery", label: "Kirim terakhir", type: "date" },
      ],
    },
  ],
  sections: [],
  chain: () => ["LEADER_BISNIS"],
  extraGaps: (d) => minMaxGaps(d, "stock", "Stok"),
  flags: (d, ctx) => {
    const today = submittedIso(ctx);
    return rows(d, "stock").flatMap((r): FormFlag[] => {
      const name = productName(d, r.productId) || "Produk";
      const out: FormFlag[] = [];
      const stock = num(r.stock);
      if (!Number.isNaN(stock) && !isEmpty(r.min) && stock < num(r.min)) out.push({ tone: "warn", text: `${name}: stok di bawah min` });
      if (!Number.isNaN(stock) && !isEmpty(r.max) && stock > num(r.max)) out.push({ tone: "info", text: `${name}: stok di atas max` });
      // (usulan) umur stok dari pengiriman terakhir: > 180 hari Deadstock, > 120 hari Waspada.
      if (!isEmpty(r.lastDelivery)) {
        const age = daysBetween(str(r.lastDelivery), today);
        if (age > 180) out.push({ tone: "bad", text: `${name}: Deadstock (${age} hari sejak kirim terakhir)` });
        else if (age > 120) out.push({ tone: "warn", text: `${name}: Waspada (${age} hari sejak kirim terakhir)` });
      }
      return out;
    });
  },
  titleOf: (d) => `Monitoring min-max ${customerName(d)} ${str(d.fields.period)}`.trim(),
  listColumns: [
    { label: "Customer", value: (d) => customerName(d) },
    { label: "Periode", value: (d) => str(d.fields.period) },
  ],
};

/** PPB tanpa bukti PR/RO di salah satu baris → lewat Leader Bisnis & CCO sebelum PPIC. */
export const goodsRequestNeedsApproval = (d: Pick<FormData, "tables">) => (d.tables.items ?? []).some((r) => isEmpty(r.prNumber));

const GOODS_REQUEST: FormDef = {
  type: "GOODS_REQUEST",
  code: "ppb",
  formNumber: "F-P-BIS-07-01",
  title: "Permintaan Persiapan / Pengiriman Barang",
  description: "Sales meminta barang disiapkan / dikirim; SSS mengisi due date, PPIC menyiapkan.",
  sop: "P-BIS-07",
  creatorRoles: ["SALES"],
  chainLabel: "SSS » PPIC (tanpa PR/RO: SSS » Leader Bisnis » CCO » PPIC)",
  fields: [
    customer(),
    { key: "reference", label: "Referensi PO customer / Quotation", type: "text" },
    { key: "neededDate", label: "Tanggal dibutuhkan", type: "date", required: true },
    { key: "deliveryTerms", label: "Pengiriman", type: "select", options: ["Franco", "FOB"], required: true },
    { key: "recipientPic", label: "PIC penerima", type: "text", required: true },
    { key: "recipientPhone", label: "Telepon PIC", type: "text", required: true },
    {
      key: "deliveryAddress",
      label: "Alamat kirim",
      type: "textarea",
      span: 3,
      required: ({ fields }) => fields.deliveryTerms === "Franco",
      hint: "Wajib untuk Franco.",
    },
    notes,
  ],
  tables: [
    {
      key: "items",
      label: "Barang",
      minRows: 1,
      columns: [
        product,
        packaging(),
        { key: "qty", label: "Qty", type: "number", required: true },
        { key: "prNumber", label: "Nomor PR/RO", type: "text", hint: "Kosong = perlu approval Leader Bisnis & CCO" },
      ],
    },
  ],
  sections: [
    {
      key: "sss",
      title: "Bagian SSS",
      fillBy: "SSS",
      hint: "Due date awal = tanggal diajukan + 7 hari kerja; ubah bila perlu.",
      fields: [
        { key: "dueDate", label: "Due date persiapan", type: "date", required: true },
        { key: "sssNotes", label: "Catatan SSS", type: "textarea" },
      ],
      defaults: ({ submittedAt }) => ({ dueDate: todayIsoJakarta(addWorkingHours(submittedAt ?? new Date(), 7 * WORK_HOURS_PER_DAY)) }),
    },
  ],
  chain: (d): Role[] => (goodsRequestNeedsApproval(d) ? ["SSS", "LEADER_BISNIS", "CCO", "PPIC"] : ["SSS", "PPIC"]),
  flags: (d) =>
    goodsRequestNeedsApproval(d) ? [{ tone: "warn", text: "Ada barang tanpa nomor PR/RO: perlu approval Leader Bisnis & CCO sebelum PPIC." }] : [],
  titleOf: (d) => `Persiapan barang ${customerName(d)}`.trim(),
  listColumns: [
    { label: "Customer", value: (d) => customerName(d) },
    { label: "Dibutuhkan", value: (d) => str(d.fields.neededDate) },
  ],
};

const MINMAX_REQUEST: FormDef = {
  type: "MINMAX_STOCK_REQUEST",
  code: "mm",
  formNumber: "F-P-BIS-08-01",
  title: "Permintaan Stock Min Max",
  description: "Sales meminta stok min-max dijaga untuk customer.",
  sop: "P-BIS-08",
  creatorRoles: ["SALES"],
  chainLabel: "Leader SS » Leader Bisnis » Finance » PPIC",
  fields: [
    customer(),
    { key: "periodMonths", label: "Periode berlaku (bulan)", type: "number", required: true },
    { key: "reason", label: "Alasan / dasar kebutuhan", type: "textarea", required: true, span: 3 },
    notes,
  ],
  tables: [
    {
      key: "items",
      label: "Produk",
      minRows: 1,
      columns: [
        product,
        packaging(),
        { key: "min", label: "Min", type: "number", required: true },
        { key: "max", label: "Max", type: "number", required: true },
        { key: "usagePerMonth", label: "Estimasi pemakaian / bulan", type: "number", required: true },
      ],
    },
  ],
  sections: [],
  chain: () => ["LEADER_SS", "LEADER_BISNIS", "FINANCE", "PPIC"],
  extraGaps: (d) => minMaxGaps(d, "items", "Produk"),
  titleOf: (d) => `Stock min-max ${customerName(d)}`.trim(),
  listColumns: [
    { label: "Customer", value: (d) => customerName(d) },
    { label: "Produk", value: (d) => String(rows(d, "items").length), num: true },
  ],
};

const STOCK_MOVEMENT: FormDef = {
  type: "STOCK_MOVEMENT",
  code: "ppr",
  formNumber: "F-P-BIS-08-02",
  title: "Peminjaman / Penarikan / Repacking",
  description: "Leader SS meminta peminjaman, penarikan, atau repacking barang; Supply Chain memverifikasi.",
  sop: "P-BIS-08",
  creatorRoles: ["LEADER_SS"],
  chainLabel: "Leader Bisnis » Supply Chain » FAT » PPIC",
  fields: [
    { key: "kind", label: "Jenis", type: "select", options: ["Peminjaman", "Penarikan", "Repacking"], required: true },
    customer(),
    { key: "neededDate", label: "Tanggal dibutuhkan", type: "date", required: true },
    { key: "reason", label: "Alasan", type: "textarea", required: true, span: 3 },
    notes,
  ],
  tables: [
    {
      key: "items",
      label: "Barang",
      minRows: 1,
      columns: [
        product,
        packaging("Kemasan asal"),
        { key: "qty", label: "Qty", type: "number", required: true },
        {
          key: "targetPackaging",
          label: "Kemasan tujuan",
          type: "packaging",
          productKey: "productId",
          required: ({ fields }) => fields.kind === "Repacking",
          hint: "Wajib untuk Repacking.",
        },
        { key: "location", label: "Lokasi barang", type: "text" },
      ],
    },
  ],
  sections: [
    {
      key: "supplyChain",
      title: "Verifikasi Supply Chain",
      fillBy: "SUPPLY_CHAIN",
      fields: [
        { key: "available", label: "Barang / stok tersedia", type: "select", options: ["Ya", "Tidak"], required: true },
        { key: "warehouse", label: "Lokasi gudang", type: "text", required: true },
        { key: "condition", label: "Kondisi barang", type: "text", required: true },
        { key: "scNotes", label: "Catatan verifikasi", type: "textarea" },
      ],
    },
  ],
  chain: () => ["LEADER_BISNIS", "SUPPLY_CHAIN", "FAT", "PPIC"],
  titleOf: (d) => `${str(d.fields.kind) || "Peminjaman/penarikan"} ${customerName(d)}`.trim(),
  listColumns: [
    { label: "Jenis", value: (d) => str(d.fields.kind) },
    { label: "Customer", value: (d) => customerName(d) },
  ],
};

const TECH_SUPPORT: FormDef = {
  type: "TECH_SUPPORT",
  code: "dt",
  formNumber: "F-P-BIS-09-02",
  title: "Permintaan Dukungan Teknis",
  description: "Sales meminta dukungan FTE di lokasi customer; diajukan minimal H-3.",
  sop: "P-BIS-09",
  creatorRoles: ["SALES"],
  chainLabel: "Sr. FTE » FTE",
  fields: [
    customer(),
    { key: "neededDate", label: "Tanggal dibutuhkan", type: "date", required: true, hint: "Diajukan minimal H-3." },
    { key: "site", label: "Lokasi / plant", type: "text", required: true, span: 2 },
    { key: "supportType", label: "Jenis dukungan", type: "select", options: ["Trial produk", "Troubleshooting", "Training", "Lainnya"], required: true },
    { key: "productId", label: "Produk terkait", type: "product", span: 3 },
    { key: "description", label: "Uraian kebutuhan / masalah", type: "textarea", required: true, span: 3 },
    { key: "picName", label: "PIC customer", type: "text", required: true },
    { key: "picPhone", label: "Telepon PIC", type: "text", required: true },
  ],
  tables: [],
  sections: [
    // (usulan) Sr. FTE menugaskan FTE dan menyepakati jadwal.
    {
      key: "srFte",
      title: "Penugasan Sr. FTE",
      fillBy: "SR_FTE",
      fields: [
        { key: "assignedFte", label: "FTE yang ditugaskan", type: "text", required: true },
        { key: "scheduleDate", label: "Jadwal disepakati", type: "date", required: true },
      ],
    },
  ],
  chain: () => ["SR_FTE", "FTE"],
  flags: (d, ctx) => {
    if (isEmpty(d.fields.neededDate)) return [];
    const lead = daysBetween(submittedIso(ctx), str(d.fields.neededDate));
    if (lead < 0) return [{ tone: "bad", text: "Tanggal dibutuhkan sudah lewat." }];
    return lead < 3 ? [{ tone: "warn", text: `Diajukan H-${lead}: kurang dari standar minimal H-3.` }] : [];
  },
  titleOf: (d) => `Dukungan teknis ${customerName(d)}`.trim(),
  listColumns: [
    { label: "Customer", value: (d) => customerName(d) },
    { label: "Dibutuhkan", value: (d) => str(d.fields.neededDate) },
  ],
};

const TRIAL_REPORT: FormDef = {
  type: "TRIAL_REPORT",
  code: "trl",
  formNumber: "F-P-BIS-09-04",
  title: "Laporan Hasil Trial",
  description: "Hasil trial produk di customer; dievaluasi minimal H+7 setelah trial.",
  sop: "P-BIS-09",
  creatorRoles: ["SALES", "FTE"],
  chainLabel: "Leader Bisnis » Deputy",
  fields: [
    customer(),
    { key: "trialDate", label: "Tanggal trial", type: "date", required: true },
    { key: "productId", label: "Produk", type: "product", required: true, span: 2 },
    { key: "site", label: "Lokasi / line", type: "text", required: true },
    { key: "dtReference", label: "Referensi Dukungan Teknis (nomor DT)", type: "text", span: 2 },
    { key: "participants", label: "Peserta", type: "text" },
    { key: "objective", label: "Tujuan trial", type: "textarea", required: true, span: 3 },
    { key: "conclusion", label: "Kesimpulan", type: "select", options: ["Berhasil", "Tidak berhasil", "Perlu trial ulang"], required: true },
    { key: "recommendation", label: "Rekomendasi", type: "textarea", required: true, span: 3 },
  ],
  tables: [
    {
      key: "parameters",
      label: "Parameter",
      minRows: 1,
      columns: [
        { key: "parameter", label: "Parameter", type: "text", required: true },
        { key: "target", label: "Target", type: "text", required: true },
        { key: "result", label: "Hasil", type: "text", required: true },
        { key: "unit", label: "Satuan", type: "text" },
      ],
    },
  ],
  sections: [],
  chain: () => ["LEADER_BISNIS", "DEPUTY"],
  flags: (d, ctx) => {
    if (isEmpty(d.fields.trialDate)) return [];
    const after = daysBetween(str(d.fields.trialDate), submittedIso(ctx));
    if (after < 0) return [{ tone: "bad", text: "Tanggal trial belum terjadi." }];
    return after < 7 ? [{ tone: "warn", text: `Dilaporkan H+${after} setelah trial: kurang dari standar minimal H+7.` }] : [];
  },
  titleOf: (d) => `Hasil trial ${customerName(d)} · ${productName(d, d.fields.productId)}`.trim(),
  listColumns: [
    { label: "Customer", value: (d) => customerName(d) },
    { label: "Kesimpulan", value: (d) => str(d.fields.conclusion) },
  ],
};

export const FORMS: readonly FormDef[] = [PARCEL, MONITORING, GOODS_REQUEST, MINMAX_REQUEST, STOCK_MOVEMENT, TECH_SUPPORT, TRIAL_REPORT];

export const formByCode = (code: string) => FORMS.find((f) => f.code === code);
export const formByType = (type: DocumentType) => FORMS.find((f) => f.type === type);
export const isFormType = (type: DocumentType) => FORMS.some((f) => f.type === type);
