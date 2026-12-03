import { describe, expect, it } from "vitest";
import type { OdooShippingRate } from "@/lib/odoo";
import { alternativesFor, estimateShipping } from "@/modules/shipping/calc";
import { customerQuotationHistory, type HistoryDoc } from "@/modules/quotation/history";

const rate = (id: string, capacityKg: number, cost: number, city = "Surabaya") =>
  ({ id, origin: "Jakarta", destinationCity: city, capacityKg, cost }) as OdooShippingRate;

describe("estimasi ongkir", () => {
  it("jumlah trip dibulatkan ke atas", () => {
    const e = estimateShipping({ capacityKg: 1000, cost: 500_000 }, 2500);
    expect(e.trips).toBe(3);
    expect(e.total).toBe(1_500_000);
    expect(e.perKg).toBe(600);
    expect(e.fullLoadPerKg).toBe(500);
    expect(e.utilization).toBeCloseTo(0.8333, 3);
  });
  it("berat 0 atau tidak valid: tanpa trip", () => {
    expect(estimateShipping({ capacityKg: 1000, cost: 500_000 }, 0).total).toBe(0);
    expect(estimateShipping({ capacityKg: 1000, cost: 500_000 }, Number.NaN).trips).toBe(0);
  });
  it("alternatif ke kota yang sama, termurah dulu", () => {
    const rates = [rate("big", 8000, 3_200_000), rate("small", 2000, 1_000_000), rate("other", 100, 1, "Medan")];
    expect(alternativesFor(rates, "surabaya", 1500).map((a) => a.rate.id)).toEqual(["small", "big"]);
    // Tanpa berat: urut per kg muatan penuh (big 400/kg < small 500/kg).
    expect(alternativesFor(rates, "Surabaya", 0).map((a) => a.rate.id)).toEqual(["big", "small"]);
  });
});

describe("riwayat diskon customer", () => {
  const d = (id: string, status: HistoryDoc["status"], day: number, discounts: number[]): HistoryDoc => ({
    id,
    number: id,
    status,
    submittedAt: status === "DRAFT" ? null : new Date(2026, 10, day),
    total: 0,
    discounts,
  });
  it("mengabaikan draf dan dokumen yang sedang dilihat", () => {
    const h = customerQuotationHistory(
      [d("a", "APPROVED", 1, [10, 20]), d("b", "APPROVED", 2, [30]), d("c", "REJECTED", 3, [60]), d("x", "DRAFT", 0, [90]), d("self", "IN_REVIEW", 4, [40])],
      "self",
    );
    expect(h.rows.map((r) => r.id)).toEqual(["c", "b", "a"]);
    expect(h.approvedCount).toBe(2);
    expect(h.rejectedCount).toBe(1);
    expect(h.highestApprovedDiscount).toBe(30);
    expect(h.averageApprovedDiscount).toBe(25);
  });
  it("belum ada yang disetujui: null", () => {
    expect(customerQuotationHistory([]).highestApprovedDiscount).toBeNull();
  });
});
