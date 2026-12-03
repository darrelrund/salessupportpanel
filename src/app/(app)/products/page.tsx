import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { formatRupiah } from "@/lib/format";
import { getOdooAdapter } from "@/lib/odoo";
import { PageHeader } from "@/components/page-header";
import { SearchBox } from "@/components/search-box";

export const metadata: Metadata = { title: "Daftar Produk" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  await requireUser();
  const { q = "", category = "" } = await searchParams;
  const products = await getOdooAdapter().getProducts();
  const categories = [...new Set(products.map((p) => p.category))].sort();
  const needle = q.trim().toLowerCase();
  const rows = products
    .filter((p) => !category || p.category === category)
    .filter((p) => !needle || [p.name, p.code].some((x) => x.toLowerCase().includes(needle)))
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader eyebrow="Product" title="Daftar Produk">
        {products.length} produk dari Odoo · {categories.length} kategori.
      </PageHeader>

      <SearchBox placeholder="Cari nama atau kode produk" defaultValue={q}>
        <select name="category" defaultValue={category} aria-label="Kategori" className="input w-auto">
          <option value="">Semua kategori</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </SearchBox>

      <div className="table-card">
        <table className="tbl min-w-[680px]">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Produk</th>
              <th>Kategori</th>
              <th>Satuan</th>
              <th className="num">List price</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-mute">Tidak ada produk yang cocok.</td>
              </tr>
            )}
            {rows.map((p) => (
              <tr key={p.id}>
                <td className="font-mono text-xs whitespace-nowrap">{p.code}</td>
                <td className="font-semibold">{p.name}</td>
                <td><span className="pill pill-plain">{p.category}</span></td>
                <td className="whitespace-nowrap text-mute">{p.uom}</td>
                <td className="num font-semibold">{formatRupiah(p.listPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
