import type { Role } from "@prisma/client";
import { addWorkingHours, formatDuration, workingMsBetween, WORK_HOURS_PER_DAY } from "./time";

export { addWorkingHours, workingMsBetween, formatDuration, WORK_HOURS_PER_DAY } from "./time";

/**
 * Konfigurasi SLA (keputusan Desember 2026, flowchart SOP Sales Support revisi 202609).
 * SLA hanya MENANDAI tugas yang terlambat. Tidak ada aksi otomatis apa pun saat SLA lewat.
 */
export type SlaRule = { kind: "working"; hours: number } | { kind: "calendar"; days: number };

const workingDays = (d: number): SlaRule => ({ kind: "working", hours: d * WORK_HOURS_PER_DAY });

export const SLA_RULES = {
  /** SSS menerima (membalas) RFQ dari Sales. */
  rfqAccept: { kind: "working", hours: 4 } as SlaRule,
  /** Setiap langkah approval, per peran approver. Peran yang tidak disebut: 1 hari kerja. */
  approval: {
    LEADER_BISNIS: workingDays(1),
    LEADER_SS: workingDays(1),
    FINANCE: workingDays(1),
    CCO: workingDays(2),
    CEO: workingDays(2),
  } as Partial<Record<Role, SlaRule>>,
  /** SSS mengirim dokumen yang sudah disetujui (Quotation ke customer, PO ke PPIC). */
  send: workingDays(1),
  /** "Simpan ≤ 1 minggu" (DMS / Odoo) setelah dikirim atau disetujui. */
  archive: { kind: "calendar", days: 7 } as SlaRule,
} as const;

export const DEFAULT_APPROVAL_SLA = workingDays(1);

export function approvalSla(role: Role): SlaRule {
  return SLA_RULES.approval[role] ?? DEFAULT_APPROVAL_SLA;
}

export function describeSla(rule: SlaRule): string {
  if (rule.kind === "calendar") return `${rule.days} hari`;
  return rule.hours % WORK_HOURS_PER_DAY === 0
    ? `${rule.hours / WORK_HOURS_PER_DAY} hari kerja`
    : `${rule.hours} jam kerja`;
}

export function dueAt(rule: SlaRule, start: Date): Date {
  return rule.kind === "working" ? addWorkingHours(start, rule.hours) : new Date(start.getTime() + rule.days * 86_400_000);
}

export type SlaState = "ok" | "soon" | "late";
export type SlaInfo = { state: SlaState; dueAt: Date; label: string; rule: string };

/** Status SLA saat `now`. "soon" = sisa waktu ≤ 25% dari jatah. */
export function evaluateSla(rule: SlaRule, start: Date, now: Date = new Date()): SlaInfo {
  const due = dueAt(rule, start);
  const working = rule.kind === "working";
  const total = working ? rule.hours * 3_600_000 : rule.days * 86_400_000;
  const late = now.getTime() > due.getTime();
  const remaining = late ? 0 : working ? workingMsBetween(now, due) : due.getTime() - now.getTime();
  if (late) {
    const over = working ? workingMsBetween(due, now) : now.getTime() - due.getTime();
    return { state: "late", dueAt: due, label: `Lewat SLA ${formatDuration(over, working)}`, rule: describeSla(rule) };
  }
  const state: SlaState = remaining <= total * 0.25 ? "soon" : "ok";
  return { state, dueAt: due, label: `Sisa ${formatDuration(remaining, working)}`, rule: describeSla(rule) };
}
