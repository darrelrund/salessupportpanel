import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getTaskQueue } from "@/lib/approval/queue";
import { stepLabel } from "@/lib/approval/engine";
import { formatDateTime } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";

export default async function TasksPage() {
  const user = await requireUser();
  const tasks = await getTaskQueue(user);

  return (
    <section>
      <h1 className="mb-4 text-2xl font-semibold">Antrean Tugas</h1>
      {tasks.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
          Tidak ada tugas yang menunggu Anda.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr>
                <th className="px-4 py-2">Dokumen</th>
                <th className="px-4 py-2">Nomor</th>
                <th className="px-4 py-2">Pengaju</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Yang perlu dilakukan</th>
                <th className="px-4 py-2">Terakhir diubah</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((doc) => {
                const todo =
                  doc.status === "IN_REVIEW" && doc.currentRole
                    ? stepLabel(doc.currentRole)
                    : doc.status === "RETURNED"
                      ? "Revisi & ajukan ulang"
                      : "Lengkapi & ajukan";
                return (
                  <tr key={doc.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-2">
                      <Link href={`/quotations/${doc.id}`} className="font-medium text-emerald-700 hover:underline">
                        {doc.title}
                      </Link>
                    </td>
                    <td className="px-4 py-2 font-mono text-xs">{doc.number ?? "—"}</td>
                    <td className="px-4 py-2">{doc.createdBy.name}</td>
                    <td className="px-4 py-2"><StatusBadge status={doc.status} /></td>
                    <td className="px-4 py-2">{todo}</td>
                    <td className="px-4 py-2 text-slate-500">{formatDateTime(doc.updatedAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
