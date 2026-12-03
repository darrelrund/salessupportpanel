import { describe, expect, it } from "vitest";
import { canAcceptRfq, canCancelRfq, canCreateRfq, canQuoteRfq, discountForTarget, quotationInputFromRfq, type RfqState } from "@/modules/rfq/rules";
import type { RfqData } from "@/modules/rfq/schema";

const sales = { id: "sales1", role: "SALES" as const };
const sss = { id: "sss1", role: "SSS" as const };
const sss2 = { id: "sss2", role: "SSS" as const };
const rfq = (over: Partial<RfqState> = {}): RfqState => ({ status: "NEW", requestedById: "sales1", assignedToId: null, ...over });

describe("alur RFQ", () => {
  it("hanya Sales yang membuat RFQ", () => {
    expect(canCreateRfq(sales)).toBe(true);
    expect(canCreateRfq(sss)).toBe(false);
  });
  it("SSS menerima RFQ baru", () => {
    expect(canAcceptRfq(rfq(), sss)).toBe(true);
    expect(canAcceptRfq(rfq(), sales)).toBe(false);
    expect(canAcceptRfq(rfq({ status: "ACCEPTED", assignedToId: "sss1" }), sss2)).toBe(false);
  });
  it("hanya SSS yang menerima yang membuat Quotation", () => {
    const accepted = rfq({ status: "ACCEPTED", assignedToId: "sss1" });
    expect(canQuoteRfq(accepted, sss)).toBe(true);
    expect(canQuoteRfq(accepted, sss2)).toBe(false);
    expect(canQuoteRfq(rfq(), sss)).toBe(false);
  });
  it("hanya pembuat yang membatalkan, sebelum Quotation dibuat", () => {
    expect(canCancelRfq(rfq(), sales)).toBe(true);
    expect(canCancelRfq(rfq(), { id: "sales2", role: "SALES" })).toBe(false);
    expect(canCancelRfq(rfq({ status: "QUOTED" }), sales)).toBe(false);
  });
});

describe("harga target → diskon", () => {
  it("menghitung diskon 2 desimal", () => {
    expect(discountForTarget(100_000, 60_000)).toBe(40);
    expect(discountForTarget(30_000, 20_000)).toBe(33.33);
  });
  it("tanpa target atau target ≥ list: 0", () => {
    expect(discountForTarget(100_000, undefined)).toBe(0);
    expect(discountForTarget(100_000, 120_000)).toBe(0);
  });
  it("isi awal Quotation dari RFQ memakai list price + diskon dari target", () => {
    const data = {
      customerId: "C003",
      items: [],
      lines: [
        { productId: "P1", qty: 10, listPrice: 100_000, targetPrice: 45_000 },
        { productId: "P2", qty: 5, listPrice: 50_000 },
      ],
      top: "NET30",
      delivery: { terms: "FRANCO", city: "Surabaya" },
      specialTypes: [],
      notes: "",
    } as unknown as RfqData;
    const input = quotationInputFromRfq(data);
    expect(input.items).toEqual([
      { productId: "P1", qty: 10, unitPrice: 100_000, discount: 55 },
      { productId: "P2", qty: 5, unitPrice: 50_000, discount: 0 },
    ]);
    expect(input.validityDays).toBe(30);
    expect(input.delivery).toEqual({ terms: "FRANCO", city: "Surabaya" });
  });
});
