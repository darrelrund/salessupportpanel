import { MockOdooAdapter } from "./mock-adapter";
import type { OdooAdapter } from "./types";

export type * from "./types";

let instance: OdooAdapter | null = null;

/** Adapter dipilih lewat env ODOO_ADAPTER. Fase 1 hanya "mock". */
export function getOdooAdapter(): OdooAdapter {
  if (instance) return instance;
  const kind = process.env.ODOO_ADAPTER ?? "mock";
  switch (kind) {
    case "mock":
      instance = new MockOdooAdapter();
      return instance;
    default:
      throw new Error(`ODOO_ADAPTER "${kind}" belum tersedia (adapter Odoo asli direncanakan di Fase 3).`);
  }
}
