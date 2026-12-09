import { describe, expect, it } from "vitest";
import type { Role } from "@prisma/client";
import { ApprovalError, canAct, signForRoles, submit, transition, type DocState } from "@/lib/approval/engine";

const sss = { id: "u-sss", role: "SSS" as const };
const leaderSs = { id: "u-lss", role: "LEADER_SS" as const };
const leaderBisnis = { id: "u-lb", role: "LEADER_BISNIS" as const };
const cco = { id: "u-cco", role: "CCO" as const };

const ROUTINE: Role[] = ["LEADER_BISNIS"];
const SPECIAL: Role[] = ["LEADER_BISNIS", "LEADER_SS", "CCO"];

const inReview = (chain: Role[], step = 0): DocState => ({
  type: "QUOTATION",
  status: "IN_REVIEW",
  chain,
  currentStep: step,
  createdById: sss.id,
});

describe("approval engine", () => {
  it("Quotation rutin: satu APPROVE dari Leader Bisnis → APPROVED", () => {
    expect(transition(inReview(ROUTINE), "APPROVE", leaderBisnis)).toMatchObject({
      status: "APPROVED",
      currentRole: null,
    });
  });

  it("Quotation khusus: harus melewati LB → Leader SS → CCO, satu per satu", () => {
    const s1 = transition(inReview(SPECIAL), "APPROVE", leaderBisnis);
    expect(s1).toMatchObject({ status: "IN_REVIEW", currentStep: 1, currentRole: "LEADER_SS" });
    const s2 = transition(inReview(SPECIAL, 1), "APPROVE", leaderSs);
    expect(s2).toMatchObject({ status: "IN_REVIEW", currentStep: 2, currentRole: "CCO" });
    expect(transition(inReview(SPECIAL, 2), "APPROVE", cco).status).toBe("APPROVED");
  });

  it("tidak ada auto-approve: step yang belum ditindak tidak bisa dilompati", () => {
    expect(() => transition(inReview(SPECIAL), "APPROVE", cco)).toThrow(ApprovalError);
    expect(transition(inReview(SPECIAL), "APPROVE", leaderBisnis).status).not.toBe("APPROVED");
  });

  it.each(["REJECT", "RETURN"] as const)("%s tanpa catatan ditolak", (action) => {
    expect(() => transition(inReview(ROUTINE), action, leaderBisnis)).toThrow(ApprovalError);
    expect(() => transition(inReview(ROUTINE), action, leaderBisnis, "   ")).toThrow(/Catatan wajib/);
  });

  it("REJECT dengan catatan → REJECTED", () => {
    expect(transition(inReview(SPECIAL, 2), "REJECT", cco, "Margin terlalu tipis").status).toBe("REJECTED");
  });

  it("RETURN dengan catatan → RETURNED dan kembali ke step 0", () => {
    expect(transition(inReview(SPECIAL, 1), "RETURN", leaderSs, "Revisi diskon")).toMatchObject({
      status: "RETURNED",
      currentStep: 0,
      currentRole: null,
    });
  });

  it("peran yang salah tidak bisa bertindak", () => {
    expect(() => transition(inReview(ROUTINE), "APPROVE", cco)).toThrow(ApprovalError);
    expect(() => transition(inReview(ROUTINE), "APPROVE", { id: "u-sss2", role: "SSS" })).toThrow(ApprovalError);
  });

  it("pengaju tidak boleh menindak dokumennya sendiri", () => {
    const own: DocState = { ...inReview(ROUTINE), createdById: leaderBisnis.id };
    expect(() => transition(own, "APPROVE", leaderBisnis)).toThrow(/sendiri/);
    expect(canAct(own, leaderBisnis)).toBe(false);
  });

  it.each(["DRAFT", "RETURNED", "APPROVED", "REJECTED"] as const)("tidak bisa bertindak pada status %s", (status) => {
    expect(() => transition({ ...inReview(ROUTINE), status }, "APPROVE", leaderBisnis)).toThrow(ApprovalError);
  });

  it("submit: hanya pengaju, dari DRAFT/RETURNED, menyimpan jalur dan mulai di step 0", () => {
    const draft = { status: "DRAFT" as const, createdById: sss.id };
    expect(submit(draft, sss, SPECIAL)).toEqual({
      status: "IN_REVIEW",
      chain: SPECIAL,
      currentStep: 0,
      currentRole: "LEADER_BISNIS",
    });
    expect(submit({ ...draft, status: "RETURNED" }, sss, ROUTINE).status).toBe("IN_REVIEW");
    expect(() => submit(draft, leaderBisnis, ROUTINE)).toThrow(ApprovalError);
    expect(() => submit({ ...draft, status: "IN_REVIEW" }, sss, ROUTINE)).toThrow(ApprovalError);
  });

  it("submit menolak jalur kosong (tidak ada dokumen yang lolos tanpa approval)", () => {
    expect(() => submit({ status: "DRAFT", createdById: sss.id }, sss, [])).toThrow(/kosong/);
  });

  it("submit menolak jalur yang memuat peran pengaju", () => {
    expect(() => submit({ status: "DRAFT", createdById: sss.id }, sss, ["SSS", "LEADER_BISNIS"])).toThrow(ApprovalError);
  });
});

describe("sign-for Leader Bisnis oleh Leader SS", () => {
  it("Quotation rutin: Leader SS boleh menindak, tercatat sebagai sign-for", () => {
    expect(signForRoles(inReview(ROUTINE))).toEqual(["LEADER_SS"]);
    expect(canAct(inReview(ROUTINE), leaderSs)).toBe(true);
    expect(transition(inReview(ROUTINE), "APPROVE", leaderSs)).toMatchObject({ status: "APPROVED", signFor: true, requiredRole: "LEADER_BISNIS" });
  });
  it("Leader Bisnis sendiri bukan sign-for", () => {
    expect(transition(inReview(ROUTINE), "APPROVE", leaderBisnis).signFor).toBe(false);
  });
  it("Quotation khusus: Leader SS tidak bisa sign-for step Leader Bisnis", () => {
    expect(signForRoles(inReview(SPECIAL))).toEqual([]);
    expect(canAct(inReview(SPECIAL), leaderSs)).toBe(false);
    expect(() => transition(inReview(SPECIAL), "APPROVE", leaderSs)).toThrow(ApprovalError);
  });
  it("hanya untuk Quotation", () => {
    expect(signForRoles({ ...inReview(ROUTINE), type: "CREDIT_LIMIT" })).toEqual([]);
  });
  it("catatan tetap wajib saat Tolak / Kembalikan", () => {
    expect(() => transition(inReview(ROUTINE), "RETURN", leaderSs, " ")).toThrow(/Catatan wajib/);
    expect(transition(inReview(ROUTINE), "REJECT", leaderSs, "Harga salah")).toMatchObject({ status: "REJECTED", signFor: true });
  });
  it("pengaju tetap tidak boleh menindak dokumennya sendiri", () => {
    const own = { ...inReview(ROUTINE), createdById: leaderSs.id };
    expect(canAct(own, leaderSs)).toBe(false);
    expect(() => transition(own, "APPROVE", leaderSs)).toThrow(ApprovalError);
  });
});
