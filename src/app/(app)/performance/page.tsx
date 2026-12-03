import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { formatRupiah } from "@/lib/format";
import { Kpi } from "@/components/kpi";
import { PageHeader } from "@/components/page-header";
import { ValueBar } from "@/components/value-bar";
import { getQuotationPerformance } from "@/modules/quotation/performance";

export const metadata: Metadata = { title: "Performance" };

const pct = (n: number | null) => (n === null ? "—" : `${Math.round(n * 100)}%`);
const hours = (h: number | null) => (h === null ? "—" : h < 24 ? `${h.toFixed(1)} jam` : `${(h / 24).toFixed(1)} hari`);

type Row = { key: string; label: string; count: number; value: number; approved: number };

function BreakdownTable({ title, firstCol, rows }: { title: string; firstCol: string; rows: Row[] }) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  return (
    <section className="table-card">
      <h2 className="section-title px-4 pt-4 pb-3">{title}</h2>
      {rows.length === 0 ? (
        <p className="px-4 pb-4 text-[13.5px] text-mute">Belum ada data.</p>
      ) : (
        <table className="tbl min-w-[420px]">
          <thead>
            <tr>
              <th>{firstCol}</th>
              <th className="num">Quotation</th>
              <th className="num">Disetujui</th>
              <th className="num w-[34%]">Nilai</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td className="font-medium">{r.label}</td>
                <td className="num">{r.count}</td>
                <td className="num">{r.approved}</td>
                <td className="num">
                  <div className="font-semibold">{formatRupiah(r.value)}</div>
                  <div className="mt-1.5 flex justify-end">
                    <ValueBar value={r.value} max={max} label={`${r.label}: ${formatRupiah(r.value)}`} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default async function PerformancePage() {
  await requireUser();
  const p = await getQuotationPerformance();

  return (
    <>
      <PageHeader eyebrow="Sales" title="Performance">
        Kinerja quotation yang sudah diajukan. Dihitung dari data aplikasi; target penjualan belum tersedia.
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Nilai diajukan" value={formatRupiah(p.value)} sub={`${p.submitted} quotation · sebelum PPN`} />
        <Kpi label="Approval rate" value={pct(p.approvalRate)} sub={`${p.approvedCount} disetujui · ${p.rejectedCount} ditolak`} />
        <Kpi label="Rata-rata waktu approval" value={hours(p.avgApprovalHours)} sub="dari diajukan sampai disetujui" />
        <Kpi label="Quotation khusus" value={pct(p.specialShare)} sub={`${p.inReview} masih dalam review`} />
      </div>

      <BreakdownTable title="Per bulan pengajuan" firstCol="Bulan" rows={p.byMonth} />
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <BreakdownTable title="Per pembuat (SSS)" firstCol="Pembuat" rows={p.byCreator} />
        <BreakdownTable title="Top 10 customer" firstCol="Customer" rows={p.byCustomer} />
      </div>
    </>
  );
}
