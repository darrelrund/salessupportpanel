import { prisma } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth";
import { getOdooAdapter } from "@/lib/odoo";
import { countRepeatOrders } from "./top";

import { getDocumentForViewer, visibilityFilter } from "@/lib/documents/queries";

export async function listQuotations(user: CurrentUser) {
  return prisma.document.findMany({
    where: { type: "QUOTATION", ...visibilityFilter(user) },
    include: { createdBy: { select: { name: true } } },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
}

/** Quotation untuk satu customer Odoo (aturan visibilitas draft sama dengan daftar Quotation). */
export async function listQuotationsForCustomer(user: CurrentUser, customerId: string) {
  return prisma.document.findMany({
    where: { type: "QUOTATION", data: { path: ["customerId"], equals: customerId }, ...visibilityFilter(user) },
    include: { createdBy: { select: { name: true } } },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });
}

export async function getQuotationForViewer(user: CurrentUser, id: string) {
  return getDocumentForViewer(user, id, "QUOTATION");
}

/** Data master untuk form Quotation, termasuk jumlah repeat order per customer (untuk membatasi opsi TOP di UI). */
export async function getQuotationFormOptions() {
  const odoo = getOdooAdapter();
  const [customers, products, shippingRates] = await Promise.all([
    odoo.getCustomers(),
    odoo.getProducts(),
    odoo.getShippingRates(),
  ]);
  const customersWithHistory = await Promise.all(
    customers.map(async (c) => ({
      id: c.id,
      name: c.name,
      city: c.city,
      repeatOrderCount: countRepeatOrders(await odoo.getOrderHistory(c.id)),
    })),
  );
  return { customers: customersWithHistory, products, shippingRates };
}

export type QuotationFormOptions = Awaited<ReturnType<typeof getQuotationFormOptions>>;

/** Angka ringkas untuk kotak KPI di antrean tugas. */
export async function getQuotationStats() {
  const docs = await prisma.document.findMany({
    where: { type: "QUOTATION", status: { not: "DRAFT" } },
    select: { status: true, data: true },
  });
  const approved = docs.filter((d) => d.status === "APPROVED");
  const approvedValue = approved.reduce((sum, d) => {
    const total = (d.data as { total?: unknown } | null)?.total;
    return sum + (typeof total === "number" ? total : 0);
  }, 0);
  return {
    total: docs.length,
    inReview: docs.filter((d) => d.status === "IN_REVIEW").length,
    approved: approved.length,
    approvedValue,
  };
}
