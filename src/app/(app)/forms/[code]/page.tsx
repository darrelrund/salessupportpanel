import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { listDocuments } from "@/lib/documents/queries";
import { parseFormData } from "@/lib/forms";
import { formatDateTime } from "@/lib/format";
import { DetailLink } from "@/components/detail-link";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { formByCode } from "@/modules/forms/definitions";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  return { title: formByCode((await params).code)?.title ?? "Formulir" };
}

export default async function FormListPage({ params }: { params: Promise<{ code: string }> }) {
  const def = formByCode((await params).code);
  if (!def) notFound();
  const user = await requireUser();
  const docs = await listDocuments(user, def.type);
  const cols = def.listColumns ?? [];
  return (
    <>
      <PageHeader
        back={{ href: "/forms", label: "Formulir" }}
        eyebrow={<span className="font-mono">{def.formNumber}</span>}
        title={def.title}
        actions={def.creatorRoles.includes(user.role) && <Link href={`/forms/${def.code}/new`} className="btn btn-primary">+ Buat</Link>}
      >
        {def.description} Jalur: {def.chainLabel}.
      </PageHeader>
      {docs.length === 0 ? (
        <div className="card py-10 text-center text-mute">Belum ada formulir.</div>
      ) : (
        <div className="table-card">
          <table className="tbl min-w-[900px]">
            <thead>
              <tr>
                <th>Nomor</th>
                <th>Judul</th>
                {cols.map((c) => (
                  <th key={c.label} className={c.num ? "num" : ""}>{c.label}</th>
                ))}
                <th>Pembuat</th>
                <th>Status</th>
                <th>Diperbarui</th>
                <th><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {docs.map((d) => {
                const data = parseFormData(d.data);
                return (
                  <tr key={d.id}>
                    <td className="font-mono text-xs font-semibold whitespace-nowrap">{d.number ?? "Draf"}</td>
                    <td className="font-medium">{def.titleOf(data)}</td>
                    {cols.map((c) => (
                      <td key={c.label} className={c.num ? "num" : "whitespace-nowrap"}>{c.value(data)}</td>
                    ))}
                    <td className="whitespace-nowrap">{d.createdBy.name}</td>
                    <td><StatusBadge status={d.status} waitingFor={d.currentRole} type={d.type} sentAt={d.sentAt} archivedAt={d.archivedAt} /></td>
                    <td className="text-[13px] whitespace-nowrap text-mute">{formatDateTime(d.updatedAt)}</td>
                    <td className="text-right"><DetailLink href={`/forms/${def.code}/${d.id}`} label={d.number ?? "draf"} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
