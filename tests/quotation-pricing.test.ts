import { describe, expect, it } from "vitest";
import { creditUsage } from "@/modules/credit-limit/rules";
import { finalPrice, initialPrice, lineSubtotal, lineWeightKg, withVat } from "@/modules/quotation/pricing";
import { quotationGaps } from "@/modules/quotation/rules";

describe("harga per kemasan", () => {
  it("initial = PL per liter × isi kemasan (Pail 25 / Drum 200 / IBC 1.000 L)", () => {
    expect(initialPrice(95_000, "PAIL")).toBe(2_375_000);
    expect(initialPrice(95_000, "DRUM")).toBe(19_000_000);
    expect(initialPrice(42_000, "IBC")).toBe(42_000_000);
  });
  it("final = initial × (1 − diskon), subtotal = final × qty", () => {
    const fin = finalPrice(19_000_000, 10);
    expect(fin).toBe(17_100_000);
    expect(lineSubtotal(fin, 2)).toBe(34_200_000);
    expect(finalPrice(2_375_000, 0)).toBe(2_375_000);
  });
  it("berat = liter × berat jenis × qty", () => {
    expect(lineWeightKg("DRUM", 1.2, 3)).toBe(720);
  });
  it("PPN 11% untuk Quotation Letter", () => {
    expect(withVat(10_000_000)).toEqual({ subtotal: 10_000_000, vat: 1_100_000, grandTotal: 11_100_000 });
  });
});

describe("kelengkapan Quotation sebelum diajukan", () => {
  const item = [{}];
  const franco = {
    terms: "FRANCO" as const,
    recipientCompany: "PT Maju",
    recipientPic: "Budi",
    recipientPhone: "0812",
    address: "Jl. Industri 1",
    city: "Bekasi",
  };
  it("Franco lengkap → tidak ada kekurangan", () => {
    expect(quotationGaps({ items: item, delivery: franco })).toEqual([]);
  });
  it("Franco tanpa alamat & kota → ditolak", () => {
    expect(quotationGaps({ items: item, delivery: { ...franco, address: " ", city: "" } })).toEqual(["Alamat lengkap", "Kota"]);
  });
  it("FOB butuh titik serah + recipient, bukan alamat", () => {
    expect(quotationGaps({ items: item, delivery: { terms: "FOB", recipientCompany: "PT Maju", recipientPic: "Budi" } })).toEqual([
      "Titik serah",
    ]);
    expect(
      quotationGaps({ items: item, delivery: { terms: "FOB", handoverPoint: "Gudang Cikarang", recipientCompany: "PT Maju", recipientPic: "Budi" } }),
    ).toEqual([]);
  });
  it("tanpa produk / tanpa pengiriman", () => {
    expect(quotationGaps({ items: [], delivery: null })).toEqual(["Minimal satu produk", "Pengiriman (Franco / FOB)"]);
  });
});

describe("peringatan credit limit 90%", () => {
  const base = { limit: 100_000_000, outstanding: 60_000_000, top: "NET30" as const };
  it("tepat 90% belum ditandai, di atas 90% ditandai", () => {
    expect(creditUsage({ ...base, amount: 30_000_000 })).toMatchObject({ pct: 90, warn: false });
    expect(creditUsage({ ...base, amount: 30_000_001 }).warn).toBe(true);
  });
  it("CBD tidak memakai limit", () => {
    expect(creditUsage({ ...base, amount: 80_000_000, top: "CBD" })).toMatchObject({ applicable: false, warn: false });
  });
  it("tanpa limit: pct null, TOP kredit tetap ditandai", () => {
    expect(creditUsage({ ...base, limit: 0, amount: 1 })).toMatchObject({ pct: null, warn: true });
  });
});
