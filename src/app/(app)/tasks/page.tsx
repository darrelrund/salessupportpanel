import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/roles";
import { getTasks } from "@/lib/tasks";
import { getSignForQueue } from "@/lib/approval/queue";
import { approvalSla, evaluateSla } from "@/lib/sla";
import { PageHeader } from "@/components/page-header";
import { SlaPill } from "@/components/sla-pill";

export const metadata: Metadata = { title: "Antrean tugas" };

export default async function TasksPage() {
  const user = await requireUser();
  const [tasks, signFor] = await Promise.all([getTasks(user), getSignForQueue(user)]);
  const late = tasks.filter((t) => t.sla?.state === "late").length;
  const decisions = tasks.filter((t) => t.category === "approval").length;

  return (
    <>
      <PageHeader eyebrow={ROLE_LABELS[user.role]} title="Antrean tugas saya">
        {tasks.length} tugas · {decisions} perlu keputusan Anda · {late} lewat SLA. Urut dari yang paling mendesak; setiap
        keputusan tetap ditekan manual.
      </PageHeader>

      {tasks.length === 0 ? (
        <div className="card py-10 text-center text-mute">
          Tidak ada tugas yang menunggu Anda.
          {user.role === "SSS" && (
            <div className="mt-3"><Link href="/quotations/new" className="btn btn-primary">Buat Quotation</Link></div>
          )}
          {user.role === "SALES" && (
            <div className="mt-3"><Link href="/rfq/new" className="btn btn-primary">Kirim RFQ</Link></div>
          )}
        </div>
      ) : (
        <div className="table-card">
          <table className="tbl min-w-[980px]">
            <thead>
              <tr>
                <th>Dokumen</th>
                <th>Yang perlu dilakukan</th>
                <th>SLA</th>
                <th>Status</th>
                <th>Dari</th>
                <th>Diperbarui</th>
                <th><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((t) => (
                <tr key={t.key} className={t.sla?.state === "late" ? "bg-bad-soft/40" : ""}>
                  <td>
                    <div className="font-semibold">{t.title}</div>
                    <div className="text-xs text-mute">
                      {t.typeLabel}
                      {t.number && <span className="font-mono"> · {t.number}</span>}
                    </div>
                  </td>
                  <td>{t.todo}</td>
                  <td><SlaPill sla={t.sla} /></td>
                  <td><span className={`pill ${t.status.className}`}>{t.status.label}</span></td>
                  <td className="whitespace-nowrap">{t.createdByName}</td>
                  <td className="text-[13px] whitespace-nowrap text-mute">{formatDateTime(t.updatedAt)}</td>
                  <td className="text-right">
                    <Link href={t.href} className={`btn btn-sm ${t.primary ? "btn-primary" : ""}`}>{t.actionLabel}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {signFor.length > 0 && (
        <section className="mt-6">
          <h2 className="section-title mb-1">Bisa sign-for · Quotation rutin menunggu Leader Bisnis</h2>
          <p className="mb-3 text-[13px] text-mute">
            Tugas Leader Bisnis, bukan tugas Anda (tidak dihitung di antrean & SLA Anda). Tindak hanya bila Leader Bisnis sedang
            di site; keputusan tercatat sebagai sign-for.
          </p>
          <div className="table-card">
            <table className="tbl min-w-[760px]">
              <thead>
                <tr>
                  <th>Dokumen</th>
                  <th>SLA Leader Bisnis</th>
                  <th>Dari</th>
                  <th>Diajukan</th>
                  <th><span className="sr-only">Aksi</span></th>
                </tr>
              </thead>
              <tbody>
                {signFor.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div className="font-semibold">{d.title}</div>
                      <div className="font-mono text-xs text-mute">{d.number}</div>
                    </td>
                    <td><SlaPill sla={evaluateSla(approvalSla("LEADER_BISNIS"), d.currentStepSince ?? d.updatedAt)} /></td>
                    <td className="whitespace-nowrap">{d.createdBy.name}</td>
                    <td className="text-[13px] whitespace-nowrap text-mute">{d.submittedAt ? formatDateTime(d.submittedAt) : "—"}</td>
                    <td className="text-right">
                      <Link href={`/quotations/${d.id}`} className="btn btn-sm">Tinjau (sign-for)</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
