import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { listQuotations } from "@/modules/quotation/queries";
import { parseQuotationData } from "@/modules/quotation/service";
import { TOP_LABELS } from "@/modules/quotation/top";

export default async function QuotationsPage() {
  const user = await requireUser();
  const docs = await listQuotations(user);

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Penawaran (SPH)</h1>
        {user.role === "SSS" && (
          <Link href="/quotations/new" className="btn-primary">+ Buat SPH</Link>
        )}
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>
              <th className="px-4 py-2">Nomor</th>
              <th className="px-4 py-2">Customer</th>
              <th className="px-4 py-2">TOP</th>
              <th className="px-4 py-2 text-right">Total</th>
              <th className="px-4 py-2">Pengaju</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Diubah</th>
            </tr>
          </thead>
          <tbody>
            {docs.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">Belum ada SPH.</td>
              </tr>
            )}
            {docs.map((doc) => {
              const data = parseQuotationData(doc.data);
              return (
                <tr key={doc.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-2 font-mono text-xs">
                    <Link href={`/quotations/${doc.id}`} className="text-emerald-700 hover:underline">
                      {doc.number ?? "(draft)"}
                    </Link>
                    {data.specialReasons.length > 0 && (
                      <span className="ml-1 rounded bg-violet-100 px-1.5 py-0.5 font-sans text-[10px] font-medium text-violet-800">Khusus</span>
                    )}
                  </td>
                  <td className="px-4 py-2">{data.customer.name}</td>
                  <td className="px-4 py-2">
                    {TOP_LABELS[data.top]}
                    {data.topException && <span className="ml-1 text-xs text-amber-700">(di luar standar)</span>}
                  </td>
                  <td className="px-4 py-2 text-right">{formatRupiah(data.total)}</td>
                  <td className="px-4 py-2">{doc.createdBy.name}</td>
                  <td className="px-4 py-2"><StatusBadge status={doc.status} /></td>
                  <td className="px-4 py-2 text-slate-500">{formatDateTime(doc.updatedAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
