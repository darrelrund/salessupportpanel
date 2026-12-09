import "server-only";
import type { CurrentUser } from "@/lib/auth";
import { listDocuments } from "@/lib/documents/queries";
import { getOdooAdapter } from "@/lib/odoo";
import { listQuotations } from "@/modules/quotation/queries";
import { listRfqs } from "@/modules/rfq/queries";
import { FORMS } from "@/modules/forms/definitions";
import { parseRecordPath, recordPosition, type RecordNav } from "./position";

/** Urutan id per section, SAMA dengan urutan di halaman daftarnya (dan aturan visibilitasnya). */
const SECTIONS: Record<string, { label: string; ids: (user: CurrentUser) => Promise<string[]> }> = {
  "/quotations": { label: "Quotation", ids: async (u) => (await listQuotations(u)).map((d) => d.id) },
  "/rfq": { label: "RFQ", ids: async (u) => (await listRfqs(u)).map((r) => r.id) },
  "/purchase-orders": { label: "Penerimaan PO", ids: async (u) => (await listDocuments(u, "PURCHASE_ORDER")).map((d) => d.id) },
  "/credit-limits": { label: "Credit Limit", ids: async (u) => (await listDocuments(u, "CREDIT_LIMIT")).map((d) => d.id) },
  "/customer-registrations": {
    label: "Pendaftaran",
    ids: async (u) => (await listDocuments(u, "CUSTOMER_REGISTRATION")).map((d) => d.id),
  },
  ...Object.fromEntries(
    FORMS.map((f) => [`/forms/${f.code}`, { label: f.code.toUpperCase(), ids: async (u: CurrentUser) => (await listDocuments(u, f.type)).map((d) => d.id) }]),
  ),
  "/customers": {
    label: "Customer",
    ids: async () => (await getOdooAdapter().getCustomers()).sort((a, b) => a.name.localeCompare(b.name)).map((c) => c.id),
  },
  "/shipping-costs": {
    label: "Tarif",
    ids: async () =>
      (await getOdooAdapter().getShippingRates()).sort((a, b) => a.origin.localeCompare(b.origin) || a.cost - b.cost).map((r) => r.id),
  },
};

export async function getRecordNav(user: CurrentUser, path: string): Promise<RecordNav | null> {
  const parsed = parseRecordPath(path);
  const section = parsed && SECTIONS[parsed.base];
  if (!parsed || !section) return null;
  return recordPosition(section.label, parsed.base, await section.ids(user), parsed.id);
}
