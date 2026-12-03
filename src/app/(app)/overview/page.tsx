import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getTasks } from "@/lib/tasks";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/roles";
import { Kpi } from "@/components/kpi";
import { PageHeader } from "@/components/page-header";
import { SlaPill } from "@/components/sla-pill";
import { StatusBadge } from "@/components/status-badge";
import { getQuotationStats, listQuotations } from "@/modules/quotation/queries";
import { parseQuotationData } from "@/modules/quotation/service";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage() {
  const user = await requireUser();
  const [tasks, stats, quotations] = await Promise.all([getTasks(user), getQuotationStats(), listQuotations(user)]);
  const recent = quotations.slice(0, 5);
  const late = tasks.filter((t) => t.sla?.state === "late").length;

  return (
    <>
      <PageHeader
        eyebrow={ROLE_LABELS[user.role]}
        title={`Selamat datang, ${user.name.replace(/\s*\(.*\)/, "")}`}
        actions={
          user.role === "SSS" ? (
            <Link href="/quotations/new" className="btn btn-primary">+ Buat Quotation</Link>
          ) : user.role === "SALES" ? (
            <Link href="/rfq/new" className="btn btn-primary">+ Kirim RFQ</Link>
          ) : null
        }
      >
        Ringkasan pekerjaan Sales Support hari ini.
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Tugas saya" value={tasks.length} sub={late > 0 ? `${late} lewat SLA` : "semua dalam SLA"} />
        <Kpi label="Menunggu approval" value={stats.inReview} sub="semua peran" />
        <Kpi label="Quotation disetujui" value={stats.approved} sub={`dari ${stats.total} diajukan`} />
        <Kpi label="Nilai quotation disetujui" value={formatRupiah(stats.approvedValue)} sub="sebelum PPN" />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="card !p-0">
          <div className="flex items-center justify-between px-5 pt-4 pb-3">
            <h2 className="section-title">Perlu tindakan Anda</h2>
            <Link href="/tasks" className="text-[13px] font-medium text-acc hover:underline">Lihat semua</Link>
          </div>
          {tasks.length === 0 ? (
            <p className="px-5 pb-5 text-[13.5px] text-mute">Tidak ada tugas yang menunggu Anda.</p>
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {tasks.slice(0, 5).map((t) => (
                <li key={t.key}>
                  <Link href={t.href} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-soft">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{t.title}</span>
                      <span className="text-[12.5px] text-mute">
                        {t.typeLabel} · {t.todo}
                      </span>
                    </span>
                    {t.sla ? <SlaPill sla={t.sla} /> : <span className={`pill ${t.status.className}`}>{t.status.label}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card !p-0">
          <div className="flex items-center justify-between px-5 pt-4 pb-3">
            <h2 className="section-title">Quotation terbaru</h2>
            <Link href="/quotations" className="text-[13px] font-medium text-acc hover:underline">Lihat semua</Link>
          </div>
          {recent.length === 0 ? (
            <p className="px-5 pb-5 text-[13.5px] text-mute">Belum ada quotation.</p>
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {recent.map((q) => {
                const data = parseQuotationData(q.data);
                return (
                  <li key={q.id}>
                    <Link href={`/quotations/${q.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-soft">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{data.customer.name}</span>
                        <span className="font-mono text-xs text-mute">{q.number ?? "Draf"}</span>
                        <span className="text-[12.5px] text-mute"> · {formatDateTime(q.updatedAt)}</span>
                      </span>
                      <span className="flex flex-col items-end gap-1">
                        <span className="font-semibold tabular-nums">{formatRupiah(data.total)}</span>
                        <StatusBadge status={q.status} waitingFor={q.currentRole} type={q.type} sentAt={q.sentAt} archivedAt={q.archivedAt} />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
