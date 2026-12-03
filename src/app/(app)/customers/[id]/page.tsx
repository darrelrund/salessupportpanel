import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { formatDate, formatDateTime, formatRupiah } from "@/lib/format";
import { getOdooAdapter } from "@/lib/odoo";
import type { OdooOrderState } from "@/lib/odoo/types";
import { Kpi } from "@/components/kpi";
import { DetailLink } from "@/components/detail-link";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { listQuotationsForCustomer } from "@/modules/quotation/queries";
import { parseQuotationData } from "@/modules/quotation/service";
import { countRepeatOrders, REPEAT_ORDER_THRESHOLD, TOP_LABELS } from "@/modules/quotation/top";

export const metadata: Metadata = { title: "Detail customer" };

const ORDER_STATE: Record<OdooOrderState, { label: string; pill: string; counted: boolean }> = {
  draft: { label: "Draf", pill: "", counted: false },
  confirmed: { label: "Dikonfirmasi", pill: "pill-info", counted: true },
  done: { label: "Selesai", pill: "pill-acc", counted: true },
  cancelled: { label: "Dibatalkan", pill: "pill-bad", counted: false },
};

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const odoo = getOdooAdapter();
  const customer = await odoo.getCustomer(id);
  if (!customer) notFound();

  const [orders, quotations] = await Promise.all([odoo.getOrderHistory(id), listQuotationsForCustomer(user, id)]);
  const sortedOrders = [...orders].sort((a, b) => b.date.localeCompare(a.date));
  const counted = orders.filter((o) => ORDER_STATE[o.state].counted);
  const repeatOrders = countRepeatOrders(orders);
  const creditTop = repeatOrders >= REPEAT_ORDER_THRESHOLD;
  const orderValue = counted.reduce((s, o) => s + o.amountTotal, 0);
  const lastOrder = counted.map((o) => o.date).sort().at(-1);
  const toCredit = REPEAT_ORDER_THRESHOLD - repeatOrders;

  return (
    <>
      <PageHeader
        back={{ href: "/customers", label: "Customer Database" }}
        eyebrow={<span className="font-mono">{customer.id}</span>}
        title={customer.name}
        actions={
          user.role === "SSS" ? (
            <Link href={`/quotations/new?customer=${customer.id}`} className="btn btn-primary">+ Buat Quotation</Link>
          ) : (
            user.role === "SALES" && (
              <>
                <Link href={`/credit-limits/new?customer=${customer.id}`} className="btn">Ajukan credit limit</Link>
                <Link href={`/rfq/new?customer=${customer.id}`} className="btn btn-primary">+ RFQ</Link>
              </>
            )
          )
        }
      >
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {creditTop ? <span className="pill pill-acc">TOP kredit</span> : <span className="pill pill-warn">CBD</span>}
          <span>{customer.address}, {customer.city}</span>
          <span>
            NPWP <span className="font-mono">{customer.npwp ?? "belum ada"}</span>
          </span>
        </span>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Repeat order"
          value={repeatOrders}
          sub={creditTop ? "TOP kredit boleh dipilih" : `${toCredit} order lagi sampai TOP kredit`}
        />
        <Kpi label="Nilai order" value={orderValue > 0 ? formatRupiah(orderValue) : "—"} sub="confirmed + done" />
        <Kpi label="Order terakhir" value={lastOrder ? formatDate(lastOrder) : "—"} sub={lastOrder ? "confirmed / done" : "belum ada order"} />
        <Kpi label="Quotation" value={quotations.length} sub="di aplikasi ini" />
      </div>

      {!creditTop && (
        <div className="callout callout-warn">
          <strong>TOP standar CBD.</strong> Customer ini baru punya {repeatOrders} repeat order. TOP kredit tetap bisa
          dipilih di Quotation, tetapi ditandai &ldquo;TOP di luar standar&rdquo; dan diputuskan Leader Bisnis.
        </div>
      )}

      <section className="table-card">
        <h2 className="section-title px-4 pt-4 pb-3">Riwayat sales order (Odoo)</h2>
        {sortedOrders.length === 0 ? (
          <p className="px-4 pb-4 text-[13.5px] text-mute">Belum ada sales order.</p>
        ) : (
          <table className="tbl min-w-[620px]">
            <thead>
              <tr>
                <th>Nomor SO</th>
                <th>Tanggal</th>
                <th>Status</th>
                <th>Repeat order</th>
                <th className="num">Nilai</th>
              </tr>
            </thead>
            <tbody>
              {sortedOrders.map((o) => {
                const st = ORDER_STATE[o.state];
                return (
                  <tr key={o.id} className={st.counted ? "" : "text-mute"}>
                    <td className="font-mono text-xs whitespace-nowrap">{o.name}</td>
                    <td className="whitespace-nowrap">{formatDate(o.date)}</td>
                    <td><span className={`pill ${st.pill}`}>{st.label}</span></td>
                    <td className="text-[13px]">{st.counted ? "Dihitung" : "Tidak dihitung"}</td>
                    <td className={`num ${st.counted ? "font-semibold" : "line-through"}`}>{formatRupiah(o.amountTotal)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section className="table-card">
        <h2 className="section-title px-4 pt-4 pb-3">Quotation</h2>
        {quotations.length === 0 ? (
          <p className="px-4 pb-4 text-[13.5px] text-mute">Belum ada Quotation untuk customer ini.</p>
        ) : (
          <table className="tbl min-w-[900px]">
            <thead>
              <tr>
                <th>Nomor</th>
                <th>TOP</th>
                <th className="num">Nilai</th>
                <th>Dibuat oleh</th>
                <th>Status</th>
                <th>Diperbarui</th>
                <th><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {quotations.map((doc) => {
                const data = parseQuotationData(doc.data);
                return (
                  <tr key={doc.id}>
                    <td className="whitespace-nowrap">
                      <Link href={`/quotations/${doc.id}`} className="font-mono text-xs font-semibold text-acc hover:underline">
                        {doc.number ?? "Draf"}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap">
                      {TOP_LABELS[data.top]}
                      {data.topException && <span className="pill pill-warn pill-plain ml-2">di luar standar</span>}
                    </td>
                    <td className="num font-semibold">{formatRupiah(data.total)}</td>
                    <td>{doc.createdBy.name}</td>
                    <td><StatusBadge status={doc.status} waitingFor={doc.currentRole} /></td>
                    <td className="text-[13px] whitespace-nowrap text-mute">{formatDateTime(doc.updatedAt)}</td>
                    <td className="text-right"><DetailLink href={`/quotations/${doc.id}`} label={doc.number ?? "draf"} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
