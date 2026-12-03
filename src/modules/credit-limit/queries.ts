import { getOdooAdapter } from "@/lib/odoo";
import { currentLimitFor } from "./service";
import { orderStats } from "./rules";

/** Customer + limit yang berlaku + piutang + ringkasan order, untuk form Credit Limit dan PO. */
export async function getCustomerCreditOptions() {
  const odoo = getOdooAdapter();
  const customers = await odoo.getCustomers();
  return Promise.all(
    customers.map(async (c) => {
      const [limit, orders] = await Promise.all([currentLimitFor(c.id, c.creditLimit), odoo.getOrderHistory(c.id)]);
      return {
        id: c.id,
        name: c.name,
        city: c.city,
        odooLimit: c.creditLimit,
        limit: limit.limit,
        limitSource: limit.source,
        outstanding: c.outstanding,
        ...orderStats(orders),
      };
    }),
  );
}

export type CustomerCreditOption = Awaited<ReturnType<typeof getCustomerCreditOptions>>[number];
