import { describe, expect, it } from "vitest";
import type { OdooSaleOrder } from "@/lib/odoo";
import { CREDIT_LIMIT_CHAIN, effectiveCreditLimit, orderStats } from "@/modules/credit-limit/rules";
import { registrationGaps, REGISTRATION_CHAIN } from "@/modules/customer-registration/rules";
import type { RegistrationData } from "@/modules/customer-registration/schema";

const order = (date: string, state: OdooSaleOrder["state"], amountTotal: number): OdooSaleOrder => ({
  id: `${date}-${state}`,
  name: "SO",
  customerId: "C",
  date,
  state,
  amountTotal,
});

describe("credit limit", () => {
  it("jalur: Leader Bisnis → Leader SS → Finance", () => {
    expect(CREDIT_LIMIT_CHAIN).toEqual(["LEADER_BISNIS", "LEADER_SS", "FINANCE"]);
  });
  it("statistik order hanya menghitung confirmed/done, 12 bulan terakhir", () => {
    const stats = orderStats(
      [
        order("2026-10-01", "done", 10),
        order("2026-06-01", "confirmed", 20),
        order("2025-06-01", "done", 40),
        order("2026-11-01", "cancelled", 80),
        order("2026-11-02", "draft", 160),
      ],
      new Date("2026-12-03T00:00:00Z"),
    );
    expect(stats).toEqual({ repeatOrderCount: 3, orderCount12m: 2, orderValue12m: 30 });
  });
  it("limit berlaku: pengajuan terakhir yang disetujui, selain itu Odoo", () => {
    expect(effectiveCreditLimit(25, [])).toEqual({ limit: 25, source: "odoo" });
    expect(
      effectiveCreditLimit(25, [
        { requestedLimit: 50, approvedAt: new Date("2026-10-01"), number: "CL/2026/10/0001" },
        { requestedLimit: 70, approvedAt: new Date("2026-11-01"), number: "CL/2026/11/0001" },
      ]),
    ).toEqual({ limit: 70, source: "app", number: "CL/2026/11/0001" });
  });
});

describe("pendaftaran customer", () => {
  const base = {
    npwp: "01.234.567.8-901.000",
    nib: "1234567890123",
    pkp: false,
    documents: { npwp: true, nib: true, sppkp: false },
    ocrFields: [],
    ocrSources: [],
    ocrVerified: false,
  } as unknown as RegistrationData;

  it("jalur: Leader SS → Finance", () => {
    expect(REGISTRATION_CHAIN).toEqual(["LEADER_SS", "FINANCE"]);
  });
  it("lengkap: tidak ada kekurangan", () => {
    expect(registrationGaps(base)).toEqual([]);
  });
  it("nomor dan dokumen NIB/NPWP wajib", () => {
    const gaps = registrationGaps({ ...base, npwp: "", nib: "", documents: { npwp: false, nib: false, sppkp: false } });
    expect(gaps).toHaveLength(4);
  });
  it("SPPKP wajib untuk customer PKP", () => {
    expect(registrationGaps({ ...base, pkp: true })).toEqual(["Dokumen SPPKP belum diterima (customer PKP)"]);
  });
  it("isian hasil OCR wajib dicocokkan sebelum diajukan", () => {
    const ocr = { ...base, ocrFields: ["npwp", "companyName"], ocrSources: ["NPWP"] } as RegistrationData;
    expect(registrationGaps(ocr)).toEqual(["Isian hasil OCR belum dicocokkan dengan dokumen asli"]);
    expect(registrationGaps({ ...ocr, ocrVerified: true })).toEqual([]);
  });
});
