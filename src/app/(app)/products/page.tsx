import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { formatRupiah } from "@/lib/format";
import { getOdooAdapter } from "@/lib/odoo";
import { PageHeader } from "@/components/page-header";
import { initialPrice, PACKAGING_CODES, PACKAGING_LABELS } from "@/modules/quotation/pricing";
import { SearchBox } from "@/components/search-box";

export const metadata: Metadata = { title: "Daftar Produk" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; family?: string }> }) {
  await requireUser();
  const { q = "", family = "" } = await searchParams;
  const products = await getOdooAdapter().getProducts();
  const families = [...new Set(products.map((p) => p.family))].sort();
  const needle = q.trim().toLowerCase();
  const rows = products
    .filter((p) => !family || p.family === family)
    .filter((p) => !needle || [p.name, p.code, p.family, p.variant].some((x) => x.toLowerCase().includes(needle)))
    .sort((a, b) => a.family.localeCompare(b.family) || a.variant.localeCompare(b.variant));

  return (
    <>
      <PageHeader eyebrow="Product" title="Daftar Produk">
        {products.length} produk dari Odoo · {families.length} product family. Harga PL per liter; harga per kemasan =
        PL × isi kemasan.
      </PageHeader>

      <SearchBox placeholder="Cari nama, kode, family, atau variant" defaultValue={q}>
        <select name="family" defaultValue={family} aria-label="Product family" className="input w-auto">
          <option value="">Semua family</option>
          {families.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </SearchBox>

      <div className="table-card">
        <table className="tbl min-w-[860px]">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Family</th>
              <th>Variant</th>
              <th className="num">PL / liter</th>
              {PACKAGING_CODES.map((k) => (
                <th key={k} className="num">{PACKAGING_LABELS[k]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={4 + PACKAGING_CODES.length} className="py-8 text-center text-mute">Tidak ada produk yang cocok.</td>
              </tr>
            )}
            {rows.map((p) => (
              <tr key={p.id}>
                <td className="font-mono text-xs whitespace-nowrap">{p.code}</td>
                <td><span className="pill pill-plain">{p.family}</span></td>
                <td className="font-semibold">{p.variant}</td>
                <td className="num font-semibold">{formatRupiah(p.pricePerLiter)}</td>
                {PACKAGING_CODES.map((k) => (
                  <td key={k} className="num">
                    {p.packagings.includes(k) ? formatRupiah(initialPrice(p.pricePerLiter, k)) : <span className="text-mute">—</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
