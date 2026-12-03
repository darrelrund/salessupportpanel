import { describe, expect, it } from "vitest";
import { quotationChain, specialReasons } from "@/modules/quotation/rules";

const routine = { validityDays: 30, discounts: [10, 35], specialTypes: [] as string[] };

describe("jalur approval Quotation", () => {
  it("Quotation rutin → Leader Bisnis saja", () => {
    expect(specialReasons(routine)).toEqual([]);
    expect(quotationChain(routine)).toEqual(["LEADER_BISNIS"]);
  });

  it("batas tepat (validity 30 hari, diskon 35%) masih rutin", () => {
    expect(quotationChain({ ...routine, discounts: [35] })).toEqual(["LEADER_BISNIS"]);
  });

  it("masa berlaku > 30 hari → Quotation khusus", () => {
    expect(quotationChain({ ...routine, validityDays: 31 })).toEqual(["LEADER_BISNIS", "LEADER_SS", "CCO"]);
  });

  it("diskon > 35% → Quotation khusus", () => {
    expect(quotationChain({ ...routine, discounts: [36] })).toEqual(["LEADER_BISNIS", "LEADER_SS", "CCO"]);
  });

  it("diskon > 50% → tambah CEO", () => {
    expect(quotationChain({ ...routine, discounts: [5, 51] })).toEqual(["LEADER_BISNIS", "LEADER_SS", "CCO", "CEO"]);
  });

  it("diskon tepat 50% tidak perlu CEO", () => {
    expect(quotationChain({ ...routine, discounts: [50] })).not.toContain("CEO");
  });

  it("jenis penawaran khusus → Quotation khusus, alasan dicatat", () => {
    const input = { ...routine, specialTypes: ["Consignment"] };
    expect(specialReasons(input)).toEqual(["Consignment"]);
    expect(quotationChain(input)).toEqual(["LEADER_BISNIS", "LEADER_SS", "CCO"]);
  });
});
