import { describe, expect, it } from "vitest";
import { comparePoToQuotation, creditCheck, hasMismatch, PURCHASE_ORDER_CHAIN } from "@/modules/purchase-order/rules";

const quotation = {
  lines: [
    { productId: "P1", packaging: "DRUM" as const, name: "Resin A", qty: 10, netPrice: 90_000 },
    { productId: "P2", packaging: "PAIL" as const, name: "Pelarut B", qty: 4, netPrice: 50_000 },
  ],
  top: "NET30" as const,
  validityDays: 30,
  approvedAt: new Date("2026-11-01T03:00:00Z"),
};
const po = (over: Partial<Parameters<typeof comparePoToQuotation>[0]> = {}) => ({
  items: [
    { productId: "P1", packaging: "DRUM" as const, name: "Resin A", qty: 10, unitPrice: 90_000 },
    { productId: "P2", packaging: "PAIL" as const, name: "Pelarut B", qty: 4, unitPrice: 50_000 },
  ],
  top: "NET30" as const,
  poDate: "2026-11-15",
  ...over,
});

describe("cek PO vs Quotation", () => {
  it("PO sesuai: tidak ada catatan", () => {
    expect(comparePoToQuotation(po(), quotation)).toEqual([]);
  });
  it("harga beda dari harga net, produk di luar Quotation, dan TOP beda = mismatch", () => {
    const issues = comparePoToQuotation(
      po({
        items: [
          { productId: "P1", packaging: "DRUM" as const, name: "Resin A", qty: 10, unitPrice: 100_000 },
          { productId: "P2", packaging: "PAIL" as const, name: "Pelarut B", qty: 4, unitPrice: 50_000 },
          { productId: "P9", packaging: "DRUM" as const, name: "Lain", qty: 1, unitPrice: 1 },
        ],
        top: "NET45",
      }),
      quotation,
    );
    expect(issues.map((i) => i.kind).sort()).toEqual(["PRICE", "PRODUCT", "TOP"]);
    expect(hasMismatch(issues)).toBe(true);
  });
  it("qty beda dan produk tidak dipesan hanya info", () => {
    const issues = comparePoToQuotation(po({ items: [{ productId: "P1", packaging: "DRUM" as const, name: "Resin A", qty: 20, unitPrice: 90_000 }] }), quotation);
    expect(issues.map((i) => i.kind).sort()).toEqual(["NOT_ORDERED", "QTY"]);
    expect(hasMismatch(issues)).toBe(false);
  });
  it("produk sama dengan kemasan berbeda = mismatch kemasan", () => {
    const issues = comparePoToQuotation(
      po({
        items: [
          { productId: "P1", packaging: "IBC", name: "Resin A", qty: 2, unitPrice: 450_000 },
          { productId: "P2", packaging: "PAIL", name: "Pelarut B", qty: 4, unitPrice: 50_000 },
        ],
      }),
      quotation,
    );
    expect(issues.map((i) => i.kind)).toEqual(["PACKAGING"]);
    expect(issues[0]!.message).toBe("Kemasan Resin A: PO IBC 1.000 L, Quotation Drum 200 L");
    expect(hasMismatch(issues)).toBe(true);
  });
  it("PO setelah masa berlaku Quotation habis = mismatch", () => {
    expect(comparePoToQuotation(po({ poDate: "2026-12-01" }), quotation)).toEqual([]);
    expect(comparePoToQuotation(po({ poDate: "2026-12-02" }), quotation).map((i) => i.kind)).toEqual(["EXPIRED"]);
  });
  it("disetujui Leader SS", () => {
    expect(PURCHASE_ORDER_CHAIN).toEqual(["LEADER_SS"]);
  });
});

describe("cek credit limit", () => {
  it("CBD tidak memakai credit limit", () => {
    const c = creditCheck({ top: "CBD", limit: 0, outstanding: 0, poTotal: 10_000_000 });
    expect(c.applicable).toBe(false);
    expect(c.over).toBe(false);
  });
  it("piutang + PO melebihi limit ditandai, tidak diblokir", () => {
    const c = creditCheck({ top: "NET30", limit: 25_000_000, outstanding: 8_300_000, poTotal: 20_000_000 });
    expect(c.exposure).toBe(28_300_000);
    expect(c.headroom).toBe(16_700_000);
    expect(c.over).toBe(true);
  });
  it("tepat di limit masih aman", () => {
    expect(creditCheck({ top: "NET14", limit: 10, outstanding: 4, poTotal: 6 }).over).toBe(false);
  });
});
