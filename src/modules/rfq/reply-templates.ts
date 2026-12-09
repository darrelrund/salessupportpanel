import type { RfqStatus } from "@prisma/client";

/**
 * Template balasan SSS ke Sales untuk RFQ (P-BIS-01/02 "balas penerimaan"). Murni (tanpa I/O) supaya bisa dites
 * dan dipakai di form (pratinjau) maupun server (validasi). Teks hasil template boleh diedit SSS sebelum dikirim.
 * Balasan hanya informasi ke internal; tidak mengubah harga, status Quotation, atau mengirim apa pun ke customer.
 */
export const REPLY_TEMPLATE_KEYS = ["ACCEPTED", "NEW_CUSTOMER", "NEED_INFO", "PROGRESS", "QUOTED"] as const;
export type ReplyTemplateKey = (typeof REPLY_TEMPLATE_KEYS)[number];

export const REPLY_TEMPLATES: Record<
  ReplyTemplateKey,
  { label: string; description: string; statuses: readonly RfqStatus[]; prospectOnly?: boolean }
> = {
  ACCEPTED: { label: "Konfirmasi diterima", description: "RFQ diterima & sedang diproses, dengan target draf Quotation", statuses: ["NEW", "ACCEPTED"] },
  NEW_CUSTOMER: {
    label: "Customer baru: proses pendaftaran",
    description: "Minta dokumen legal untuk Pendaftaran Customer sebelum Quotation dibuat",
    statuses: ["NEW", "ACCEPTED"],
    prospectOnly: true,
  },
  NEED_INFO: { label: "Butuh data tambahan", description: "Minta Sales melengkapi data sebelum Quotation dibuat", statuses: ["NEW", "ACCEPTED"] },
  PROGRESS: { label: "Update progres", description: "Kabar terbaru proses Quotation", statuses: ["ACCEPTED", "QUOTED"] },
  QUOTED: { label: "Quotation sudah dibuat", description: "Nomor & status Quotation dari RFQ ini", statuses: ["QUOTED"] },
};

export const REPLY_MAX_LENGTH = 4000;

/** Placeholder template yang belum diganti SSS, mis. "[isi tanggal target]" atau "[sebutkan data …]". */
export const hasUnfilledPlaceholder = (body: string) => /\[(isi|sebutkan)\b[^\]]*\]/i.test(body);

export const isReplyTemplateKey = (k: unknown): k is ReplyTemplateKey =>
  typeof k === "string" && (REPLY_TEMPLATE_KEYS as readonly string[]).includes(k);

/** Template yang cocok untuk status RFQ saat ini (urut sesuai daftar di atas). "Customer baru" hanya untuk RFQ prospek. */
export function templatesFor(status: RfqStatus, opts: { prospect?: boolean } = {}): ReplyTemplateKey[] {
  return REPLY_TEMPLATE_KEYS.filter((k) => REPLY_TEMPLATES[k].statuses.includes(status) && (!REPLY_TEMPLATES[k].prospectOnly || !!opts.prospect));
}

export type ReplyContext = {
  salesName: string;
  sssName: string;
  rfqNumber: string;
  customerName: string;
  lines: readonly { name: string; qty: number; uom: string }[];
  /** Tanggal dibutuhkan Sales (YYYY-MM-DD), bila diisi. */
  neededBy?: string | null;
  /** Target draf Quotation siap (YYYY-MM-DD), dipilih SSS. */
  target?: string | null;
  quotation?: { number: string | null; statusLabel: string } | null;
};

const dateFmt = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const formatReplyDate = (iso: string) => dateFmt.format(new Date(`${iso}T00:00:00Z`));

/** Nama depan untuk sapaan ("Sari (Sales)" → "Sari"). */
const firstName = (name: string) => name.replace(/\(.*?\)/g, "").trim().split(/\s+/)[0] || name;

function productList(lines: ReplyContext["lines"]): string {
  return lines.map((l) => `- ${l.name} · ${l.qty.toLocaleString("id-ID")} ${l.uom}`).join("\n");
}

/** Isi template dengan data RFQ. Hasilnya teks biasa (siap disalin ke WA / email). */
export function renderReply(key: ReplyTemplateKey, ctx: ReplyContext): string {
  const hi = `Halo ${firstName(ctx.salesName)},`;
  const ref = `${ctx.rfqNumber} untuk ${ctx.customerName}`;
  const sign = `Salam,\n${ctx.sssName}\nSales Support`;
  const needed = ctx.neededBy ? `\nKebutuhan customer: ${formatReplyDate(ctx.neededBy)}.` : "";
  const q = ctx.quotation;

  switch (key) {
    case "ACCEPTED":
      return [
        hi,
        "",
        `Terima kasih, ${ref} sudah kami terima dan sedang diproses oleh ${ctx.sssName}.`,
        "",
        "Produk yang diminta:",
        productList(ctx.lines),
        "",
        `Target draf Quotation: ${ctx.target ? formatReplyDate(ctx.target) : "[isi tanggal target]"}.${needed}`,
        "Quotation tetap melalui approval sesuai ketentuan. Kami kabari lagi bila ada data yang perlu dilengkapi.",
        "",
        sign,
      ].join("\n");
    case "NEW_CUSTOMER":
      return [
        hi,
        "",
        `${ref} sudah kami terima. ${ctx.customerName} belum terdaftar di Odoo, jadi kami proses Pendaftaran Customer dulu.`,
        "Mohon bantu mintakan ke customer:",
        "- Form pendaftaran customer yang sudah diisi",
        "- NIB",
        "- NPWP perusahaan",
        "- SPPKP (bila customer PKP)",
        "",
        "Quotation kami buat setelah customer terdaftar di Odoo; TOP untuk customer baru standarnya CBD.",
        "",
        sign,
      ].join("\n");
    case "NEED_INFO":
      return [
        hi,
        "",
        `${ref} sudah kami terima. Supaya Quotation bisa segera dibuat, mohon dilengkapi data berikut:`,
        "- [sebutkan data yang dibutuhkan, mis. spesifikasi / kemasan / alamat kirim]",
        "",
        "Begitu datanya lengkap, draf Quotation langsung kami proses.",
        "",
        sign,
      ].join("\n");
    case "PROGRESS":
      return [
        hi,
        "",
        `Update untuk ${ref}:`,
        q
          ? `Quotation ${q.number ?? "(draf)"} saat ini berstatus: ${q.statusLabel}.`
          : `Draf Quotation sedang kami siapkan${ctx.target ? `, target ${formatReplyDate(ctx.target)}` : ""}.`,
        "",
        "Kami kabari lagi bila ada perubahan.",
        "",
        sign,
      ].join("\n");
    case "QUOTED":
      return [
        hi,
        "",
        `Quotation untuk ${ref} sudah dibuat: ${q?.number ?? "(draf)"}, status saat ini: ${q?.statusLabel ?? "-"}.`,
        "Setelah disetujui, Quotation akan kami kirim ke customer dan kami informasikan ke Anda.",
        "",
        sign,
      ].join("\n");
  }
}
