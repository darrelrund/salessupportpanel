import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { formatRupiah } from "@/lib/format";
import { getOdooAdapter } from "@/lib/odoo";
import { DetailLink } from "@/components/detail-link";
import { PageHeader } from "@/components/page-header";
import { SearchBox } from "@/components/search-box";

export const metadata: Metadata = { title: "Biaya Pengiriman" };

export default async function ShippingCostsPage({ searchParams }: { searchParams: Promise<{ q?: string; origin?: string }> }) {
  await requireUser();
  const { q = "", origin = "" } = await searchParams;
  const rates = await getOdooAdapter().getShippingRates();
  const origins = [...new Set(rates.map((r) => r.origin))].sort();
  const needle = q.trim().toLowerCase();
  const rows = rates
    .filter((r) => !origin || r.origin === origin)
    .filter((r) => !needle || [r.destinationCity, r.province, r.vehicle, r.carrier].some((x) => x.toLowerCase().includes(needle)))
    .sort((a, b) => a.origin.localeCompare(b.origin) || a.cost - b.cost);

  return (
    <>
      <PageHeader eyebrow="Sales" title="Biaya Pengiriman">
        Tarif pengiriman per tujuan dan armada, untuk menghitung harga Franco. Data contoh, belum dari Odoo.
      </PageHeader>

      <SearchBox placeholder="Cari kota, provinsi, armada, ekspedisi" defaultValue={q}>
        <select name="origin" defaultValue={origin} aria-label="Asal gudang" className="input w-auto">
          <option value="">Semua gudang</option>
          {origins.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      </SearchBox>

      <div className="table-card">
        <table className="tbl min-w-[1000px]">
          <thead>
            <tr>
              <th>Asal</th>
              <th>Tujuan</th>
              <th>Armada</th>
              <th className="num">Kapasitas</th>
              <th className="num">Tarif / trip</th>
              <th className="num" title="Per kg bila armada terisi penuh">Per kg penuh</th>
              <th className="num">Lead time</th>
              <th>Ekspedisi</th>
              <th><span className="sr-only">Aksi</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={9} className="py-8 text-center text-mute">Tidak ada tarif yang cocok.</td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap text-mute">{r.origin}</td>
                <td>
                  <div className="font-medium">{r.destinationCity}</div>
                  <div className="text-xs text-mute">{r.province}</div>
                </td>
                <td className="whitespace-nowrap">{r.vehicle}</td>
                <td className="num">{r.capacityKg.toLocaleString("id-ID")} kg</td>
                <td className="num font-semibold">{formatRupiah(r.cost)}</td>
                <td className="num">{formatRupiah(Math.round(r.cost / r.capacityKg))}</td>
                <td className="num">{r.leadTimeDays} hari</td>
                <td className="whitespace-nowrap">{r.carrier}</td>
                <td className="text-right"><DetailLink href={`/shipping-costs/${r.id}`} label={`${r.origin} ke ${r.destinationCity}`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
