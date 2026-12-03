import type { Role } from "@prisma/client";

/**
 * Jalur approval Quotation (SOP P-BIS-01/02, revisi 202609), lihat CLAUDE.md:
 * - Quotation dibuat dan diajukan oleh SSS.
 * - Quotation rutin: Leader Bisnis.
 * - Quotation khusus: Leader Bisnis → Leader SS → CCO, ditambah CEO bila diskon > 50%.
 *   Quotation khusus bila: masa berlaku > 30 hari, ada diskon > 35%, atau jenis penawaran khusus.
 */
export const SPECIAL_TYPES = ["Kontrak", "Consignment", "Project coating", "Template customer"] as const;
export type SpecialType = (typeof SPECIAL_TYPES)[number];

export const MAX_ROUTINE_VALIDITY_DAYS = 30;
export const SPECIAL_DISCOUNT_PCT = 35;
export const CEO_DISCOUNT_PCT = 50;

export type QuotationRuleInput = {
  validityDays: number;
  discounts: readonly number[];
  specialTypes: readonly string[];
};

export function maxDiscount(discounts: readonly number[]): number {
  return discounts.reduce((m, d) => Math.max(m, d), 0);
}

/** Alasan Quotation dianggap khusus. Kosong = Quotation rutin. */
export function specialReasons(input: QuotationRuleInput): string[] {
  const reasons: string[] = [];
  if (input.validityDays > MAX_ROUTINE_VALIDITY_DAYS) reasons.push(`masa berlaku > ${MAX_ROUTINE_VALIDITY_DAYS} hari`);
  if (maxDiscount(input.discounts) > SPECIAL_DISCOUNT_PCT) reasons.push(`diskon > ${SPECIAL_DISCOUNT_PCT}%`);
  for (const t of input.specialTypes) reasons.push(t);
  return reasons;
}

export function quotationChain(input: QuotationRuleInput): Role[] {
  if (specialReasons(input).length === 0) return ["LEADER_BISNIS"];
  const chain: Role[] = ["LEADER_BISNIS", "LEADER_SS", "CCO"];
  if (maxDiscount(input.discounts) > CEO_DISCOUNT_PCT) chain.push("CEO");
  return chain;
}
