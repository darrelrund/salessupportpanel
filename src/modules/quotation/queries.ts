import { prisma } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth";
import { getOdooAdapter } from "@/lib/odoo";
import { countRepeatOrders } from "./top";

/** Draft hanya terlihat oleh pembuatnya. SPH yang sudah diajukan terlihat oleh semua peran. */
function visibilityFilter(user: CurrentUser) {
  return { OR: [{ status: { not: "DRAFT" as const } }, { createdById: user.id }] };
}

export async function listQuotations(user: CurrentUser) {
  return prisma.document.findMany({
    where: { type: "SPH", ...visibilityFilter(user) },
    include: { createdBy: { select: { name: true } } },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
}

export async function getQuotationForViewer(user: CurrentUser, id: string) {
  const doc = await prisma.document.findFirst({
    where: { id, type: "SPH", ...visibilityFilter(user) },
    include: {
      createdBy: { select: { name: true } },
      approvals: { include: { actedBy: { select: { name: true } } }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!doc) return null;
  const auditLogs = await prisma.auditLog.findMany({
    where: { entityType: "Document", entityId: doc.id },
    include: { actor: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });
  return { ...doc, auditLogs };
}

/** Data master untuk form SPH, termasuk jumlah repeat order per customer (untuk membatasi opsi TOP di UI). */
export async function getQuotationFormOptions() {
  const odoo = getOdooAdapter();
  const [customers, products] = await Promise.all([odoo.getCustomers(), odoo.getProducts()]);
  const customersWithHistory = await Promise.all(
    customers.map(async (c) => ({
      id: c.id,
      name: c.name,
      city: c.city,
      repeatOrderCount: countRepeatOrders(await odoo.getOrderHistory(c.id)),
    })),
  );
  return { customers: customersWithHistory, products };
}

export type QuotationFormOptions = Awaited<ReturnType<typeof getQuotationFormOptions>>;
