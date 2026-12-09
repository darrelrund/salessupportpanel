import "server-only";
import type { CurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { visibilityFilter } from "@/lib/documents/queries";
import { getOdooAdapter } from "@/lib/odoo";
import { matchesQuery } from "./match";

export const MIN_QUERY = 2;
const LIMIT = 8;

/**
 * Pencarian global (menu bar): customer & produk dari Odoo, dokumen & RFQ dari DB aplikasi.
 * Aturan visibilitas sama dengan halaman daftarnya (draf hanya pembuatnya, RFQ Sales hanya miliknya).
 */
export async function globalSearch(user: CurrentUser, rawQuery: string) {
  const q = rawQuery.trim().slice(0, 100);
  if (q.length < MIN_QUERY) return null;
  const odoo = getOdooAdapter();
  const [customers, products] = await Promise.all([odoo.getCustomers(), odoo.getProducts()]);

  const customerHits = customers.filter((c) => matchesQuery([c.id, c.name, c.city, c.npwp], q));
  const productHits = products.filter((p) => matchesQuery([p.code, p.name, p.family, p.variant], q));
  const customerIds = customerHits.map((c) => c.id);

  const [documents, rfqs] = await Promise.all([
    prisma.document.findMany({
      where: {
        AND: [
          visibilityFilter(user),
          { OR: [{ number: { contains: q, mode: "insensitive" } }, { title: { contains: q, mode: "insensitive" } }] },
        ],
      },
      include: { createdBy: { select: { name: true } } },
      orderBy: { updatedAt: "desc" },
      take: LIMIT,
    }),
    prisma.quotationRequest.findMany({
      where: {
        ...(user.role === "SALES" ? { requestedById: user.id } : {}),
        OR: [{ number: { contains: q, mode: "insensitive" } }, ...(customerIds.length ? [{ customerId: { in: customerIds } }] : [])],
      },
      include: { requestedBy: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: LIMIT,
    }),
  ]);

  return {
    query: q,
    customers: customerHits.slice(0, LIMIT),
    customerTotal: customerHits.length,
    products: productHits.slice(0, LIMIT),
    productTotal: productHits.length,
    documents,
    rfqs,
  };
}
