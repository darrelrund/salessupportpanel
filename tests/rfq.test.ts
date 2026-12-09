import { describe, expect, it } from "vitest";
import {
  canAcceptRfq,
  canCancelRfq,
  canCreateRfq,
  canLinkRfqCustomer,
  canQuoteRfq,
  canRegisterFromRfq,
  discountForTarget,
  quotationInputFromRfq,
  registrationInputFromRfq,
  withDeliveryDefaults,
  type RfqState,
} from "@/modules/rfq/rules";
import { rfqInputSchema, type RfqData } from "@/modules/rfq/schema";
import { templatesFor } from "@/modules/rfq/reply-templates";

const sales = { id: "sales1", role: "SALES" as const };
const sss = { id: "sss1", role: "SSS" as const };
const sss2 = { id: "sss2", role: "SSS" as const };
const rfq = (over: Partial<RfqState> = {}): RfqState => ({ status: "NEW", requestedById: "sales1", assignedToId: null, customerId: "C001", ...over });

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
  it("isi awal Quotation dari RFQ memakai kemasan + diskon dari target", () => {
    const data = {
      customerId: "C003",
      items: [],
      customer: { id: "C003", name: "PT Tirta Lestari", city: "Surabaya" },
      lines: [
        { productId: "P1", packaging: "DRUM", qty: 10, listPrice: 100_000, targetPrice: 45_000 },
        { productId: "P2", packaging: "PAIL", qty: 5, listPrice: 50_000 },
      ],
      top: "NET30",
      pic: { email: "pic@tirta.co.id", cc: ["fin@tirta.co.id"] },
      delivery: {
        terms: "FRANCO",
        city: "Surabaya",
        recipientCompany: "PT Tirta Lestari",
        recipientPic: "Andi",
        recipientPhone: "0812",
        address: "Jl. Rungkut 5",
        province: "Jawa Timur",
        postalCode: "",
        handoverPoint: "",
        notes: "",
      },
      deliveryTime: "5 hari kerja",
      specialTypes: [],
      notes: "",
    } as unknown as RfqData;
    const input = quotationInputFromRfq(data);
    expect(input.items).toEqual([
      { productId: "P1", packaging: "DRUM", qty: 10, discount: 55 },
      { productId: "P2", packaging: "PAIL", qty: 5, discount: 0 },
    ]);
    expect(input.validityDays).toBe(30);
    expect(input.delivery).toMatchObject({ terms: "FRANCO", city: "Surabaya", recipientCompany: "PT Tirta Lestari", recipientPic: "Andi", address: "Jl. Rungkut 5" });
    expect(input.pic).toEqual({ email: "pic@tirta.co.id", cc: ["fin@tirta.co.id"] });
    expect(input.deliveryTime).toBe("5 hari kerja");
  });
});

describe("RFQ lengkap & customer baru", () => {
  const item = { productId: "P001", packaging: "PAIL", qty: 1 };
  const delivery = { terms: "FOB", handoverPoint: "WH Cakung", recipientCompany: "PT A", recipientPic: "Budi" };
  const prospect = { companyName: "PT Baru Jaya", city: "Bekasi", address: "Jl. Industri 8", picName: "Sari", picPhone: "0812999" };

  it("customer: Odoo ATAU prospek, tepat satu", () => {
    expect(rfqInputSchema.safeParse({ customerId: "C001", items: [item], top: "CBD", delivery }).success).toBe(true);
    expect(rfqInputSchema.safeParse({ prospect, items: [item], top: "CBD", delivery }).success).toBe(true);
    expect(rfqInputSchema.safeParse({ items: [item], top: "CBD", delivery }).success).toBe(false);
    expect(rfqInputSchema.safeParse({ customerId: "C001", prospect, items: [item], top: "CBD", delivery }).success).toBe(false);
    expect(rfqInputSchema.safeParse({ prospect: { ...prospect, picPhone: "" }, items: [item], top: "CBD", delivery }).success).toBe(false);
  });

  it("pengiriman kosong diisi dari customer tanpa menimpa isian Sales", () => {
    const c = { name: "PT Baru Jaya", address: "Jl. Industri 8", city: "Bekasi" };
    const franco = { terms: "FRANCO" as const, city: "", recipientCompany: "", recipientPic: "Sari", recipientPhone: "0812", address: "", province: "", postalCode: "", handoverPoint: "", notes: "" };
    expect(withDeliveryDefaults(franco, c)).toMatchObject({ recipientCompany: "PT Baru Jaya", address: "Jl. Industri 8", city: "Bekasi" });
    expect(withDeliveryDefaults({ ...franco, address: "Gudang 2" }, c).address).toBe("Gudang 2");
    expect(withDeliveryDefaults({ ...franco, terms: "FOB", address: "x", city: "y" }, c)).toMatchObject({ address: "", city: "" });
  });

  it("RFQ prospek: Quotation terkunci sampai dihubungkan ke customer Odoo", () => {
    const p = rfq({ status: "ACCEPTED", assignedToId: "sss1", customerId: null });
    expect(canQuoteRfq(p, sss)).toBe(false);
    expect(canLinkRfqCustomer(p, sss)).toBe(true);
    expect(canQuoteRfq({ ...p, customerId: "C009" }, sss)).toBe(true);
    expect(canLinkRfqCustomer({ ...p, customerId: "C009" }, sss)).toBe(false);
  });

  it("hanya SSS yang menangani yang menghubungkan customer / membuat pendaftaran", () => {
    const p = { ...rfq({ status: "ACCEPTED", assignedToId: "sss1", customerId: null }), registrationId: null };
    expect(canLinkRfqCustomer(p, sss2)).toBe(false);
    expect(canLinkRfqCustomer(p, sales)).toBe(false);
    expect(canLinkRfqCustomer({ ...p, status: "NEW", assignedToId: null }, sss)).toBe(false);
    expect(canRegisterFromRfq(p, sss)).toBe(true);
    expect(canRegisterFromRfq({ ...p, registrationId: "doc1" }, sss)).toBe(false);
  });

  it("pendaftaran customer terisi dari data prospek", () => {
    const data = { prospect: { ...prospect, picEmail: "sari@baru.co.id" }, top: "NET30" } as unknown as RfqData;
    expect(registrationInputFromRfq(data)).toMatchObject({
      companyName: "PT Baru Jaya",
      address: "Jl. Industri 8",
      city: "Bekasi",
      picName: "Sari",
      picPhone: "0812999",
      picEmail: "sari@baru.co.id",
      requestedTop: "NET30",
      ocrFields: [],
    });
    expect(registrationInputFromRfq({ top: "CBD" } as unknown as RfqData)).toBeNull();
  });

  it('template "Customer baru" hanya untuk RFQ prospek', () => {
    expect(templatesFor("NEW", { prospect: true })).toContain("NEW_CUSTOMER");
    expect(templatesFor("NEW")).not.toContain("NEW_CUSTOMER");
    expect(templatesFor("QUOTED", { prospect: true })).not.toContain("NEW_CUSTOMER");
  });
});
