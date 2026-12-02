import { describe, expect, it } from "vitest";
import type { OdooSaleOrder } from "@/lib/odoo";
import { MockOdooAdapter } from "@/lib/odoo/mock-adapter";
import { buildQuotationData } from "@/modules/quotation/service";
import { allowedTopOptions, countRepeatOrders, isTopAllowed } from "@/modules/quotation/top";

const order = (state: OdooSaleOrder["state"]): OdooSaleOrder => ({
  id: Math.random().toString(),
  name: "SO",
  customerId: "C",
  date: "2026-01-01",
  state,
  amountTotal: 1,
});

describe("aturan TOP", () => {
  it("customer baru (0 order) hanya CBD", () => {
    expect(allowedTopOptions(0)).toEqual(["CBD"]);
  });
  it("2 repeat order masih hanya CBD", () => {
    expect(allowedTopOptions(2)).toEqual(["CBD"]);
    expect(isTopAllowed("NET30", 2)).toBe(false);
  });
  it("3 repeat order boleh TOP kredit", () => {
    expect(allowedTopOptions(3)).toEqual(["CBD", "NET14", "NET30", "NET45"]);
    expect(isTopAllowed("NET45", 3)).toBe(true);
  });
  it("hanya order confirmed/done yang dihitung", () => {
    expect(countRepeatOrders([order("done"), order("confirmed"), order("draft"), order("cancelled")])).toBe(2);
  });
});

describe("buildQuotationData (validasi server dengan MockOdooAdapter)", () => {
  const odoo = new MockOdooAdapter();
  const base = { items: [{ productId: "P001", qty: 10, unitPrice: 280000 }], validUntil: "2026-12-31", notes: "" };

  it("menolak TOP kredit untuk customer baru (C001)", async () => {
    await expect(buildQuotationData({ ...base, customerId: "C001", top: "NET30" }, odoo)).rejects.toThrow(/wajib CBD/);
  });
  it("menolak TOP kredit untuk customer dengan 2 order valid + 1 cancelled (C002)", async () => {
    await expect(buildQuotationData({ ...base, customerId: "C002", top: "NET14" }, odoo)).rejects.toThrow(/customer ini: 2/);
  });
  it("mengizinkan TOP kredit untuk customer dengan 3 order (C003) dan menghitung total", async () => {
    const data = await buildQuotationData({ ...base, customerId: "C003", top: "NET30" }, odoo);
    expect(data.repeatOrderCount).toBe(3);
    expect(data.total).toBe(2800000);
    expect(data.lines[0]?.name).toBe("Caustic Soda Flakes 98%");
  });
  it("CBD selalu boleh", async () => {
    await expect(buildQuotationData({ ...base, customerId: "C001", top: "CBD" }, odoo)).resolves.toBeTruthy();
  });
  it("menolak produk yang tidak ada di Odoo", async () => {
    await expect(
      buildQuotationData({ ...base, customerId: "C001", top: "CBD", items: [{ productId: "X", qty: 1, unitPrice: 1 }] }, odoo),
    ).rejects.toThrow(/tidak ditemukan/);
  });
});
