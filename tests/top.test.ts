import { describe, expect, it } from "vitest";
import type { OdooSaleOrder } from "@/lib/odoo";
import { MockOdooAdapter } from "@/lib/odoo/mock-adapter";
import { buildQuotationData, chainFor } from "@/modules/quotation/service";
import { countRepeatOrders, isTopException, standardTopOptions } from "@/modules/quotation/top";

const order = (state: OdooSaleOrder["state"]): OdooSaleOrder => ({
  id: Math.random().toString(),
  name: "SO",
  customerId: "C",
  date: "2026-01-01",
  state,
  amountTotal: 1,
});

describe("aturan TOP", () => {
  it("customer baru (0 order): standar hanya CBD", () => {
    expect(standardTopOptions(0)).toEqual(["CBD"]);
    expect(isTopException("CBD", 0)).toBe(false);
  });
  it("2 repeat order: TOP kredit = di luar standar (ditandai, tidak diblokir)", () => {
    expect(isTopException("NET30", 2)).toBe(true);
  });
  it("3 repeat order: TOP kredit sesuai standar", () => {
    expect(standardTopOptions(3)).toEqual(["CBD", "NET14", "NET30", "NET45"]);
    expect(isTopException("NET45", 3)).toBe(false);
  });
  it("hanya order confirmed/done yang dihitung", () => {
    expect(countRepeatOrders([order("done"), order("confirmed"), order("draft"), order("cancelled")])).toBe(2);
  });
});

describe("buildQuotationData (validasi server dengan MockOdooAdapter)", () => {
  const odoo = new MockOdooAdapter();
  const base = {
    items: [{ productId: "P001", qty: 10, unitPrice: 280000, discount: 0 }],
    validityDays: 30,
    specialTypes: [],
    notes: "",
  };

  it("TOP kredit untuk customer baru (C001) diterima tetapi ditandai", async () => {
    const data = await buildQuotationData({ ...base, customerId: "C001", top: "NET30" }, odoo);
    expect(data.topException).toBe(true);
    expect(data.repeatOrderCount).toBe(0);
  });
  it("C002 (2 order valid + 1 cancelled) dengan TOP kredit ditandai", async () => {
    const data = await buildQuotationData({ ...base, customerId: "C002", top: "NET14" }, odoo);
    expect(data.repeatOrderCount).toBe(2);
    expect(data.topException).toBe(true);
  });
  it("C003 (3 order) dengan TOP kredit tidak ditandai, total dihitung", async () => {
    const data = await buildQuotationData({ ...base, customerId: "C003", top: "NET30" }, odoo);
    expect(data.topException).toBe(false);
    expect(data.total).toBe(2800000);
    expect(data.lines[0]?.name).toBe("Caustic Soda Flakes 98%");
  });
  it("diskon menghitung harga net dan subtotal", async () => {
    const data = await buildQuotationData(
      { ...base, customerId: "C003", top: "CBD", items: [{ productId: "P001", qty: 2, unitPrice: 100000, discount: 10 }] },
      odoo,
    );
    expect(data.lines[0]).toMatchObject({ netPrice: 90000, subtotal: 180000 });
  });
  it("menolak produk yang tidak ada di Odoo", async () => {
    await expect(
      buildQuotationData(
        { ...base, customerId: "C001", top: "CBD", items: [{ productId: "X", qty: 1, unitPrice: 1, discount: 0 }] },
        odoo,
      ),
    ).rejects.toThrow(/tidak ditemukan/);
  });
  it("jalur Quotation khusus ikut tersimpan dari data", async () => {
    const data = await buildQuotationData(
      { ...base, customerId: "C003", top: "CBD", specialTypes: ["Kontrak"] },
      odoo,
    );
    expect(data.specialReasons).toEqual(["Kontrak"]);
    expect(chainFor(data)).toEqual(["LEADER_BISNIS", "LEADER_SS", "CCO"]);
  });
});
