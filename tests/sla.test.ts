import { describe, expect, it } from "vitest";
import { addWorkingHours, approvalSla, describeSla, evaluateSla, formatDuration, SLA_RULES, workingMsBetween } from "@/lib/sla";

// 3 Des 2026 = Kamis. Semua waktu dalam WIB.
const wib = (s: string) => new Date(`${s}+07:00`);
const HOUR = 3_600_000;

describe("jam kerja (Senin–Jumat 08.00–17.00 WIB)", () => {
  it("menambah jam di hari yang sama", () => {
    expect(addWorkingHours(wib("2026-12-03T09:00:00"), 4)).toEqual(wib("2026-12-03T13:00:00"));
  });
  it("mulai sebelum jam kerja dihitung dari 08.00", () => {
    expect(addWorkingHours(wib("2026-12-03T06:00:00"), 2)).toEqual(wib("2026-12-03T10:00:00"));
  });
  it("menyeberang ke hari berikutnya", () => {
    expect(addWorkingHours(wib("2026-12-03T16:00:00"), 4)).toEqual(wib("2026-12-04T11:00:00"));
  });
  it("melewati akhir pekan", () => {
    expect(addWorkingHours(wib("2026-12-04T15:00:00"), 4)).toEqual(wib("2026-12-07T10:00:00"));
    expect(addWorkingHours(wib("2026-12-05T10:00:00"), 1)).toEqual(wib("2026-12-07T09:00:00"));
  });
  it("menghitung jam kerja di antara dua waktu", () => {
    expect(workingMsBetween(wib("2026-12-04T15:00:00"), wib("2026-12-07T10:00:00"))).toBe(4 * HOUR);
    expect(workingMsBetween(wib("2026-12-05T08:00:00"), wib("2026-12-06T20:00:00"))).toBe(0);
    expect(workingMsBetween(wib("2026-12-04T10:00:00"), wib("2026-12-03T10:00:00"))).toBe(0);
  });
  it("memformat durasi", () => {
    expect(formatDuration(45 * 60_000, true)).toBe("45 menit kerja");
    expect(formatDuration(9 * HOUR, true)).toBe("1 hari kerja");
    expect(formatDuration(10 * HOUR, true)).toBe("1 hari 1 jam kerja");
    expect(formatDuration(30 * HOUR, false)).toBe("1 hari 6 jam");
  });
});

describe("aturan SLA", () => {
  it("SLA approval per peran (LB 1 hari, CCO/CEO 2 hari, lainnya 1 hari)", () => {
    expect(describeSla(approvalSla("LEADER_BISNIS"))).toBe("1 hari kerja");
    expect(describeSla(approvalSla("CCO"))).toBe("2 hari kerja");
    expect(describeSla(approvalSla("CEO"))).toBe("2 hari kerja");
    expect(describeSla(approvalSla("SSS"))).toBe("1 hari kerja");
    expect(describeSla(SLA_RULES.rfqAccept)).toBe("4 jam kerja");
    expect(describeSla(SLA_RULES.archive)).toBe("7 hari");
  });

  it("RFQ: ok → hampir lewat → lewat SLA", () => {
    const start = wib("2026-12-03T09:00:00");
    const ok = evaluateSla(SLA_RULES.rfqAccept, start, wib("2026-12-03T10:00:00"));
    expect(ok.state).toBe("ok");
    expect(ok.label).toBe("Sisa 3 jam kerja");
    expect(ok.dueAt).toEqual(wib("2026-12-03T13:00:00"));

    expect(evaluateSla(SLA_RULES.rfqAccept, start, wib("2026-12-03T12:30:00")).state).toBe("soon");

    const late = evaluateSla(SLA_RULES.rfqAccept, start, wib("2026-12-03T14:00:00"));
    expect(late.state).toBe("late");
    expect(late.label).toBe("Lewat SLA 1 jam kerja");
  });

  it("akhir pekan tidak menghabiskan SLA kerja", () => {
    const start = wib("2026-12-04T16:00:00"); // Jumat sore, 1 hari kerja → Senin 16.00
    expect(evaluateSla(approvalSla("LEADER_BISNIS"), start, wib("2026-12-06T23:00:00")).state).toBe("ok");
    expect(evaluateSla(approvalSla("LEADER_BISNIS"), start, wib("2026-12-07T16:30:00")).state).toBe("late");
  });

  it("SLA arsip memakai hari kalender", () => {
    const start = wib("2026-12-01T10:00:00");
    expect(evaluateSla(SLA_RULES.archive, start, wib("2026-12-07T10:00:00")).state).toBe("soon");
    expect(evaluateSla(SLA_RULES.archive, start, wib("2026-12-09T10:00:00")).state).toBe("late");
  });
});
