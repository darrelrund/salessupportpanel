import type { Metadata } from "next";
import { PACKAGING_LABELS } from "@/modules/quotation/pricing";
import { requireUser } from "@/lib/auth";
import { formatRupiah } from "@/lib/format";
import { getOdooAdapter } from "@/lib/odoo";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Pricelist" };

export default async function PricelistPage() {
  await requireUser();
  const odoo = getOdooAdapter();
  const [products, pricelists, items] = await Promise.all([odoo.getProducts(), odoo.getPricelists(), odoo.getPricelistItems()]);
  const itemFor = (pricelistId: string, productId: string) =>
    items.find((i) => i.pricelistId === pricelistId && i.productId === productId);

  return (
    <>
      <PageHeader eyebrow="Product" title="Pricelist">
        Harga per pricelist Odoo. Harga di quotation tetap diisi SSS; pricelist ini sebagai acuan.
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-3">
        {pricelists.map((pl) => (
          <div key={pl.id} className="card !py-3.5">
            <div className="font-semibold">{pl.name}</div>
            <div className="text-[12.5px] text-mute">{pl.description}</div>
            <div className="mt-1 text-xs text-mute">{items.filter((i) => i.pricelistId === pl.id).length} produk</div>
          </div>
        ))}
      </div>

      <div className="table-card">
        <table className="tbl min-w-[820px]">
          <thead>
            <tr>
              <th>Produk</th>
              <th>Kemasan</th>
              {pricelists.map((pl) => (
                <th key={pl.id} className="num">{pl.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>
                  <div className="font-semibold">{p.name}</div>
                  <div className="font-mono text-xs text-mute">{p.code}</div>
                </td>
                <td className="text-[12.5px] whitespace-nowrap text-mute">{p.packagings.map((k) => PACKAGING_LABELS[k]).join(", ")}</td>
                {pricelists.map((pl) => {
                  const it = itemFor(pl.id, p.id);
                  const diff = it ? Math.round((1 - it.price / p.pricePerLiter) * 100) : 0;
                  return (
                    <td key={pl.id} className="num">
                      {it ? (
                        <>
                          <div className="font-semibold">{formatRupiah(it.price)}<span className="text-xs font-normal text-mute">/L</span></div>
                          <div className="text-xs text-mute">
                            {diff > 0 ? `−${diff}% · ` : ""}min. {it.minQty}
                          </div>
                        </>
                      ) : (
                        <span className="text-mute">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
