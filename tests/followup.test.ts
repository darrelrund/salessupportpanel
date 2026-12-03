import { describe, expect, it } from "vitest";
import { canDoFollowup, followupStart, lifecycleLabel, nextFollowup, type FollowupDoc } from "@/lib/documents/registry";

const approvedAt = new Date("2026-12-01T03:00:00Z");
const doc = (over: Partial<FollowupDoc> = {}): FollowupDoc => ({
  type: "QUOTATION",
  status: "APPROVED",
  createdById: "sss1",
  approvedAt,
  sentAt: null,
  archivedAt: null,
  ...over,
});
const sss1 = { id: "sss1", role: "SSS" as const };
const sss2 = { id: "sss2", role: "SSS" as const };
const lss = { id: "lss", role: "LEADER_SS" as const };

describe("langkah setelah approval (Kirim & Arsip)", () => {
  it("belum disetujui: tidak ada langkah lanjutan", () => {
    expect(nextFollowup(doc({ status: "IN_REVIEW" }))).toBeNull();
    expect(nextFollowup(doc({ status: "REJECTED" }))).toBeNull();
  });

  it("Quotation: kirim dulu, lalu arsip, lalu selesai", () => {
    expect(nextFollowup(doc())).toBe("SEND");
    const sent = doc({ sentAt: new Date() });
    expect(nextFollowup(sent)).toBe("ARCHIVE");
    expect(nextFollowup(doc({ sentAt: new Date(), archivedAt: new Date() }))).toBeNull();
  });

  it("hanya pembuat Quotation yang menandai terkirim, dan tidak boleh lompat ke arsip", () => {
    expect(canDoFollowup(doc(), sss1, "SEND")).toBe(true);
    expect(canDoFollowup(doc(), sss2, "SEND")).toBe(false);
    expect(canDoFollowup(doc(), sss1, "ARCHIVE")).toBe(false);
  });

  it("Credit limit: tanpa langkah kirim, arsip oleh Leader SS", () => {
    const cl = doc({ type: "CREDIT_LIMIT", createdById: "sales1" });
    expect(nextFollowup(cl)).toBe("ARCHIVE");
    expect(canDoFollowup(cl, lss, "ARCHIVE")).toBe(true);
    expect(canDoFollowup(cl, { id: "sales1", role: "SALES" }, "ARCHIVE")).toBe(false);
  });

  it("SLA arsip dimulai saat terkirim, atau saat disetujui bila tanpa kirim", () => {
    const sentAt = new Date("2026-12-02T03:00:00Z");
    expect(followupStart({ approvedAt, sentAt: null }, "SEND")).toEqual(approvedAt);
    expect(followupStart({ approvedAt, sentAt }, "ARCHIVE")).toEqual(sentAt);
    expect(followupStart({ approvedAt, sentAt: null }, "ARCHIVE")).toEqual(approvedAt);
  });

  it("label status setelah approval", () => {
    expect(lifecycleLabel(doc())).toBeNull();
    expect(lifecycleLabel(doc({ sentAt: new Date() }))).toBe("Terkirim");
    expect(lifecycleLabel(doc({ sentAt: new Date(), archivedAt: new Date() }))).toBe("Diarsipkan");
    expect(lifecycleLabel(doc({ type: "CREDIT_LIMIT", archivedAt: new Date() }))).toBe("Tersimpan di Odoo");
  });
});
