import type { Role } from "@prisma/client";

export const ROLE_LABELS: Record<Role, string> = {
  SALES: "Sales",
  SSS: "SSS",
  LEADER_SS: "Leader SS",
  LEADER_BISNIS: "Leader Bisnis",
  CCO: "CCO",
  CEO: "CEO",
  FINANCE: "Finance",
  PPIC: "PPIC",
  SUPPLY_CHAIN: "Supply Chain",
  FAT: "FAT",
  SR_FTE: "Sr. FTE",
  FTE: "FTE",
  DEPUTY: "Deputy",
};
