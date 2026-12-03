import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { formatRupiah } from "@/lib/format";
import { getOdooAdapter } from "@/lib/odoo";
import { DetailLink } from "@/components/detail-link";
import { PageHeader } from "@/components/page-header";
import { ShippingCalculator } from "@/components/shipping-calculator";
import { alternativesFor } from "@/modules/shipping/calc";

export const metadata: Metadata = { title: "Detail tarif pengiriman" };

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[12.5px] text-mute">{label}</div>
      <div className="font-semibold tabular-nums">{children}</div>
    </div>
  );
}

export default async function ShippingRateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser();
  const odoo = getOdooAdapter();
  const rate = await odoo.getShippingRate(id);
  if (!rate) notFound();
  const [rates, customers] = await Promise.all([odoo.getShippingRates(), odoo.getCustomers()]);
  const alternatives = alternativesFor(rates, rate.destinationCity, 0);
  const cityCustomers = customers.filter((c) => c.city.toLowerCase() === rate.destinationCity.toLowerCase());

  return (
    <>
      <PageHeader
        back={{ href: "/shipping-costs", label: "Biaya Pengiriman" }}
        eyebrow={<span className="font-mono">{rate.id}</span>}
        title={`${rate.origin} → ${rate.destinationCity}`}
      >
        {rate.province} · {rate.vehicle} · {rate.carrier}. Data contoh, belum dari Odoo.
      </PageHeader>

      <div className="card grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <Fact label="Armada">{rate.vehicle}</Fact>
        <Fact label="Kapasitas">{rate.capacityKg.toLocaleString("id-ID")} kg</Fact>
        <Fact label="Tarif / trip">{formatRupiah(rate.cost)}</Fact>
        <Fact label="Per kg (penuh)">{formatRupiah(Math.round(rate.cost / rate.capacityKg))}</Fact>
        <Fact label="Lead time">{rate.leadTimeDays} hari</Fact>
        <Fact label="Ekspedisi">{rate.carrier}</Fact>
      </div>

      <ShippingCalculator capacityKg={rate.capacityKg} cost={rate.cost} />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="table-card">
          <h2 className="section-title px-4 pt-4 pb-3">Semua tarif ke {rate.destinationCity}</h2>
          <table className="tbl min-w-[560px]">
            <thead>
              <tr>
                <th>Asal</th>
                <th>Armada</th>
                <th className="num">Kapasitas</th>
                <th className="num">Tarif / trip</th>
                <th className="num">Per kg</th>
                <th className="num">Lead</th>
                <th><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {alternatives.map(({ rate: r, estimate }, i) => (
                <tr key={r.id} className={r.id === rate.id ? "bg-acc-soft/50" : ""}>
                  <td>
                    <div className="whitespace-nowrap">{r.origin}</div>
                    {(r.id === rate.id || (i === 0 && alternatives.length > 1)) && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {r.id === rate.id && <span className="pill pill-plain pill-acc">tarif ini</span>}
                        {i === 0 && alternatives.length > 1 && <span className="pill pill-plain">termurah / kg</span>}
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap">
                    {r.vehicle}
                    <div className="text-xs text-mute">{r.carrier}</div>
                  </td>
                  <td className="num">{r.capacityKg.toLocaleString("id-ID")} kg</td>
                  <td className="num font-semibold">{formatRupiah(r.cost)}</td>
                  <td className="num">{formatRupiah(Math.round(estimate.fullLoadPerKg))}</td>
                  <td className="num">{r.leadTimeDays} hari</td>
                  <td className="text-right">{r.id !== rate.id && <DetailLink href={`/shipping-costs/${r.id}`} label={`${r.origin} ${r.vehicle}`} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <aside className="card">
          <h2 className="section-title mb-2">Customer di {rate.destinationCity}</h2>
          {cityCustomers.length === 0 ? (
            <p className="text-[13.5px] text-mute">Belum ada customer Odoo di kota ini.</p>
          ) : (
            <ul className="divide-y divide-line">
              {cityCustomers.map((c) => (
                <li key={c.id} className="py-2">
                  <Link href={`/customers/${c.id}`} className="font-semibold hover:text-acc hover:underline">{c.name}</Link>
                  <div className="text-xs text-mute">{c.address}</div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </>
  );
}
