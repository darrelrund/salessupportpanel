import { describe, expect, it } from "vitest";
import { replyPermission } from "@/modules/rfq/rules";
import {
  REPLY_TEMPLATE_KEYS,
  hasUnfilledPlaceholder,
  isReplyTemplateKey,
  renderReply,
  templatesFor,
  type ReplyContext,
} from "@/modules/rfq/reply-templates";

const ctx: ReplyContext = {
  salesName: "Sari Wulandari",
  sssName: "Dewi (SSS)",
  rfqNumber: "RFQ/2026/12/0001",
  customerName: "PT Sinar Kimia",
  lines: [
    { name: "Epoxy Primer EP-100", qty: 1200, uom: "kg" },
    { name: "Thinner T-20", qty: 50, uom: "L" },
  ],
  neededBy: "2026-12-10",
  target: "2026-12-04",
  quotation: null,
};

describe("template balasan RFQ", () => {
  it("template per status RFQ", () => {
    expect(templatesFor("NEW")).toEqual(["ACCEPTED", "NEED_INFO"]);
    expect(templatesFor("ACCEPTED")).toEqual(["ACCEPTED", "NEED_INFO", "PROGRESS"]);
    expect(templatesFor("QUOTED")).toEqual(["PROGRESS", "QUOTED"]);
    expect(templatesFor("CANCELLED")).toEqual([]);
  });

  it("konfirmasi diterima berisi nomor RFQ, customer, produk, target, dan tanda tangan SSS", () => {
    const text = renderReply("ACCEPTED", ctx);
    expect(text.startsWith("Halo Sari,")).toBe(true);
    expect(text).toContain("RFQ/2026/12/0001 untuk PT Sinar Kimia");
    expect(text).toContain("- Epoxy Primer EP-100 · 1.200 kg");
    expect(text).toContain("- Thinner T-20 · 50 L");
    expect(text).toContain("Target draf Quotation: Jumat, 4 Desember 2026.");
    expect(text).toContain("Kebutuhan customer: Kamis, 10 Desember 2026.");
    expect(text.endsWith("Salam,\nDewi (SSS)\nSales Support")).toBe(true);
    expect(hasUnfilledPlaceholder(text)).toBe(false);
  });

  it("tanpa target / butuh data: placeholder harus diisi dulu", () => {
    expect(hasUnfilledPlaceholder(renderReply("ACCEPTED", { ...ctx, target: null }))).toBe(true);
    expect(hasUnfilledPlaceholder(renderReply("NEED_INFO", ctx))).toBe(true);
    expect(hasUnfilledPlaceholder("Mohon kirim [spesifikasi kemasan]")).toBe(false);
  });

  it("Quotation sudah dibuat / progres menyebut nomor & status Quotation", () => {
    const q = { ...ctx, quotation: { number: "QUO/2026/12/0005", statusLabel: "Menunggu Leader Bisnis" } };
    expect(renderReply("QUOTED", q)).toContain("QUO/2026/12/0005, status saat ini: Menunggu Leader Bisnis");
    expect(renderReply("PROGRESS", q)).toContain("Quotation QUO/2026/12/0005 saat ini berstatus: Menunggu Leader Bisnis.");
    expect(renderReply("PROGRESS", ctx)).toContain("Draf Quotation sedang kami siapkan, target Jumat, 4 Desember 2026.");
  });

  it("kunci template divalidasi", () => {
    for (const k of REPLY_TEMPLATE_KEYS) expect(isReplyTemplateKey(k)).toBe(true);
    expect(isReplyTemplateKey("APPROVE")).toBe(false);
    expect(isReplyTemplateKey(undefined)).toBe(false);
  });
});

describe("replyPermission", () => {
  const sss = { id: "s1", role: "SSS" as const };
  const sss2 = { id: "s2", role: "SSS" as const };
  const base = { requestedById: "u1", assignedToId: null, customerId: "C001" };

  it("RFQ baru: SSS mana pun boleh terima & balas; peran lain tidak", () => {
    expect(replyPermission({ ...base, status: "NEW" }, sss)).toBe("accept");
    expect(replyPermission({ ...base, status: "NEW" }, { id: "u1", role: "SALES" })).toBeNull();
    expect(replyPermission({ ...base, status: "NEW" }, { id: "l1", role: "LEADER_SS" })).toBeNull();
  });

  it("setelah diterima: hanya SSS yang menangani boleh membalas", () => {
    const rfq = { ...base, status: "ACCEPTED" as const, assignedToId: "s1" };
    expect(replyPermission(rfq, sss)).toBe("reply");
    expect(replyPermission(rfq, sss2)).toBeNull();
    expect(replyPermission({ ...rfq, status: "QUOTED" }, sss)).toBe("reply");
    expect(replyPermission({ ...rfq, status: "CANCELLED" }, sss)).toBeNull();
  });
});
