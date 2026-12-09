import "server-only";
import { getOdooAdapter } from "@/lib/odoo";

/** Pilihan customer & produk dari Odoo untuk field formulir (customer, produk, kemasan). */
export async function getFormOptions() {
  const odoo = getOdooAdapter();
  const [customers, products] = await Promise.all([odoo.getCustomers(), odoo.getProducts()]);
  return {
    customers: customers.map((c) => ({ id: c.id, name: c.name, city: c.city })).sort((a, b) => a.name.localeCompare(b.name)),
    products: products.map((p) => ({ id: p.id, code: p.code, name: p.name, family: p.family, variant: p.variant, packagings: p.packagings })),
  };
}

export type FormOptions = Awaited<ReturnType<typeof getFormOptions>>;
