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
  const mock = new MockOdooAdapter();
  // Limit dari Odoo saja (tanpa DB): test tidak bergantung pada pengajuan Credit Limit di aplikasi.
  const odooLimit = async (_id: string, limit: number) => ({ limit, source: "odoo" as const });
  const build = (input: unknown) => buildQuotationData(input, mock, odooLimit);
  const base = {
    items: [{ productId: "P001", packaging: "PAIL", qty: 10, discount: 0 }],
    validityDays: 30,
    specialTypes: [],
    notes: "",
  };

  it("TOP kredit untuk customer baru (C001) diterima tetapi ditandai", async () => {
    const data = await build({ ...base, customerId: "C001", top: "NET30" });
    expect(data.topException).toBe(true);
    expect(data.repeatOrderCount).toBe(0);
  });
  it("C002 (2 order valid + 1 cancelled) dengan TOP kredit ditandai", async () => {
    const data = await build({ ...base, customerId: "C002", top: "NET14" });
    expect(data.repeatOrderCount).toBe(2);
    expect(data.topException).toBe(true);
  });
  it("C003 (3 order) dengan TOP kredit tidak ditandai, total dihitung", async () => {
    const data = await build({ ...base, customerId: "C003", top: "NET30" });
    expect(data.topException).toBe(false);
    // Pail 25 L × PL 95.000/L = 2.375.000 per pail × 10
    expect(data.total).toBe(23_750_000);
    expect(data.lines[0]).toMatchObject({ name: "Epoxy Coating Primer EP-100", uom: "Pail 25 L", unitPrice: 2_375_000, liters: 25 });
  });
  it("diskon menghitung harga net dan subtotal", async () => {
    const data = await build({ ...base, customerId: "C003", top: "CBD", items: [{ productId: "P001", packaging: "DRUM", qty: 2, discount: 10 }] });
    // Drum 200 L × 95.000 = 19.000.000; diskon 10% → 17.100.000
    expect(data.lines[0]).toMatchObject({ unitPrice: 19_000_000, netPrice: 17_100_000, subtotal: 34_200_000 });
  });
  it("menolak produk yang tidak ada di Odoo", async () => {
    await expect(
      build({ ...base, customerId: "C001", top: "CBD", items: [{ productId: "X", packaging: "PAIL", qty: 1, discount: 0 }] }),
    ).rejects.toThrow(/tidak ditemukan/);
  });
  it("menolak kemasan yang tidak tersedia untuk produk", async () => {
    await expect(
      build({ ...base, customerId: "C001", top: "CBD", items: [{ productId: "P006", packaging: "PAIL", qty: 1, discount: 0 }] }),
    ).rejects.toThrow(/tidak tersedia dalam kemasan Pail 25 L/);
  });
  it("peringatan credit limit > 90% hanya untuk TOP kredit", async () => {
    // C002: limit 25 jt, piutang 8,3 jt; Quotation 23,75 jt → 32,05 jt = 128,2%
    const credit = await build({ ...base, customerId: "C002", top: "NET14" });
    expect(credit.credit).toMatchObject({ applicable: true, warn: true, pct: 128.2, source: "odoo" });
    const cbd = await build({ ...base, customerId: "C002", top: "CBD" });
    expect(cbd.credit.warn).toBe(false);
    // C003: limit 75 jt, piutang 23,75 jt → 47,5 jt = 63,3%
    const ok = await build({ ...base, customerId: "C003", top: "NET30" });
    expect(ok.credit).toMatchObject({ warn: false, pct: 63.3 });
  });
  it("jalur Quotation khusus ikut tersimpan dari data", async () => {
    const data = await build({ ...base, customerId: "C003", top: "CBD", specialTypes: ["Kontrak"] });
    expect(data.specialReasons).toEqual(["Kontrak"]);
    expect(chainFor(data)).toEqual(["LEADER_BISNIS", "LEADER_SS", "CCO"]);
  });
});
