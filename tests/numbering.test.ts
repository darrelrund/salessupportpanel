import { describe, expect, it } from "vitest";
import { counterKey, formatDocumentNumber } from "@/lib/numbering/format";

describe("format nomor dokumen", () => {
  it("QUO/YYYY/MM/0001", () => {
    expect(formatDocumentNumber("QUOTATION", new Date("2026-12-02T03:00:00Z"), 1)).toBe("QUO/2026/12/0001");
    expect(formatDocumentNumber("QUOTATION", new Date("2026-12-02T03:00:00Z"), 123)).toBe("QUO/2026/12/0123");
  });

  it("memakai zona waktu Asia/Jakarta untuk pergantian bulan", () => {
    // 30 Nov 2026 18:00 UTC = 1 Des 2026 01:00 WIB
    expect(counterKey("QUOTATION", new Date("2026-11-30T18:00:00Z"))).toBe("QUO-2026-12");
    expect(counterKey("QUOTATION", new Date("2026-11-30T16:00:00Z"))).toBe("QUO-2026-11");
  });

  it("counter berbeda per bulan (reset per bulan)", () => {
    expect(counterKey("QUOTATION", new Date("2026-12-15T00:00:00Z"))).not.toBe(
      counterKey("QUOTATION", new Date("2027-01-15T00:00:00Z")),
    );
  });

  it("menolak sequence tidak valid", () => {
    expect(() => formatDocumentNumber("QUOTATION", new Date(), 0)).toThrow();
  });
});
