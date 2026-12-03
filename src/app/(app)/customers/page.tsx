import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { formatDate, formatRupiah } from "@/lib/format";
import { getOdooAdapter } from "@/lib/odoo";
import { PageHeader } from "@/components/page-header";
import { SearchBox } from "@/components/search-box";
import { countRepeatOrders, REPEAT_ORDER_THRESHOLD } from "@/modules/quotation/top";

export const metadata: Metadata = { title: "Customer Database" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireUser();
  const { q = "" } = await searchParams;
  const odoo = getOdooAdapter();
  const [customers, orders] = await Promise.all([odoo.getCustomers(), odoo.getAllOrders()]);
  const needle = q.trim().toLowerCase();

  const rows = customers
    .filter((c) => !needle || [c.name, c.city, c.npwp ?? ""].some((x) => x.toLowerCase().includes(needle)))
    .map((c) => {
      const own = orders.filter((o) => o.customerId === c.id);
      const counted = own.filter((o) => o.state === "confirmed" || o.state === "done");
      return {
        ...c,
        repeatOrders: countRepeatOrders(own),
        orderValue: counted.reduce((s, o) => s + o.amountTotal, 0),
        lastOrder: counted.map((o) => o.date).sort().at(-1) ?? null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader eyebrow="Customer" title="Customer Database">
        {customers.length} customer dari Odoo. Repeat order = sales order berstatus confirmed atau done.
      </PageHeader>

      <SearchBox placeholder="Cari nama, kota, atau NPWP" defaultValue={q} />

      <div className="table-card">
        <table className="tbl min-w-[900px]">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Kota</th>
              <th>NPWP</th>
              <th className="num">Repeat order</th>
              <th>TOP standar</th>
              <th className="num">Nilai order</th>
              <th>Order terakhir</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-mute">Tidak ada customer yang cocok.</td>
              </tr>
            )}
            {rows.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link href={`/customers/${c.id}`} className="font-semibold text-acc hover:underline">{c.name}</Link>
                  <div className="text-xs text-mute">{c.address}</div>
                </td>
                <td>{c.city}</td>
                <td className="font-mono text-xs whitespace-nowrap">{c.npwp ?? <span className="text-mute">—</span>}</td>
                <td className="num font-semibold">{c.repeatOrders}</td>
                <td>
                  {c.repeatOrders >= REPEAT_ORDER_THRESHOLD ? (
                    <span className="pill pill-acc">TOP kredit</span>
                  ) : (
                    <span className="pill pill-warn">CBD</span>
                  )}
                </td>
                <td className="num">{c.orderValue > 0 ? formatRupiah(c.orderValue) : <span className="text-mute">—</span>}</td>
                <td className="whitespace-nowrap">{c.lastOrder ? formatDate(c.lastOrder) : <span className="text-mute">Belum ada</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
