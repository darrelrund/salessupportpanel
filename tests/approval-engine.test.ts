import { describe, expect, it } from "vitest";
import { ApprovalError, canAct, submit, transition, type DocState } from "@/lib/approval/engine";

const sales = { id: "u-sales", role: "SALES" as const };
const sss = { id: "u-sss", role: "SSS" as const };
const leaderSs = { id: "u-lss", role: "LEADER_SS" as const };
const leaderBisnis = { id: "u-lb", role: "LEADER_BISNIS" as const };

const inReview = (step: number): DocState => ({
  type: "SPH",
  status: "IN_REVIEW",
  currentStep: step,
  createdById: sales.id,
});

describe("approval engine", () => {
  it("menjalankan alur SPH lengkap: SSS → Leader Bisnis → APPROVED", () => {
    const afterSss = transition(inReview(0), "APPROVE", sss);
    expect(afterSss).toMatchObject({ status: "IN_REVIEW", currentStep: 1 });
    const afterLb = transition({ ...inReview(0), ...afterSss }, "APPROVE", leaderBisnis);
    expect(afterLb).toMatchObject({ status: "APPROVED" });
  });

  it("tidak ada auto-approve: satu APPROVE dari SSS tidak membuat dokumen APPROVED", () => {
    expect(transition(inReview(0), "APPROVE", sss).status).not.toBe("APPROVED");
  });

  it.each(["REJECT", "RETURN"] as const)("%s tanpa catatan ditolak", (action) => {
    expect(() => transition(inReview(0), action, sss)).toThrow(ApprovalError);
    expect(() => transition(inReview(0), action, sss, "   ")).toThrow(/Catatan wajib/);
  });

  it("REJECT dengan catatan → REJECTED", () => {
    expect(transition(inReview(1), "REJECT", leaderBisnis, "Harga terlalu rendah").status).toBe("REJECTED");
  });

  it("RETURN dengan catatan → RETURNED dan kembali ke step 0", () => {
    expect(transition(inReview(1), "RETURN", leaderBisnis, "Revisi qty")).toMatchObject({
      status: "RETURNED",
      currentStep: 0,
    });
  });

  it("peran yang salah tidak bisa bertindak", () => {
    expect(() => transition(inReview(0), "APPROVE", leaderBisnis)).toThrow(ApprovalError);
    expect(() => transition(inReview(1), "APPROVE", sss)).toThrow(ApprovalError);
    expect(() => transition(inReview(0), "APPROVE", leaderSs)).toThrow(ApprovalError);
  });

  it("pengaju tidak boleh menindak dokumennya sendiri", () => {
    const own: DocState = { ...inReview(0), createdById: sss.id };
    expect(() => transition(own, "APPROVE", sss)).toThrow(/sendiri/);
    expect(canAct(own, sss)).toBe(false);
  });

  it.each(["DRAFT", "RETURNED", "APPROVED", "REJECTED"] as const)("tidak bisa bertindak pada status %s", (status) => {
    expect(() => transition({ ...inReview(0), status }, "APPROVE", sss)).toThrow(ApprovalError);
  });

  it("submit: hanya pengaju, dari DRAFT/RETURNED, mulai di step 0", () => {
    const draft: DocState = { ...inReview(0), status: "DRAFT" };
    expect(submit(draft, sales)).toEqual({ status: "IN_REVIEW", currentStep: 0 });
    expect(submit({ ...draft, status: "RETURNED" }, sales)).toEqual({ status: "IN_REVIEW", currentStep: 0 });
    expect(() => submit(draft, sss)).toThrow(ApprovalError);
    expect(() => submit(inReview(0), sales)).toThrow(ApprovalError);
  });
});
