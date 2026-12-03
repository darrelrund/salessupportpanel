import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listDocuments } from "@/lib/documents/queries";
import { formatDateTime } from "@/lib/format";
import { DetailLink } from "@/components/detail-link";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { parseRegistrationData } from "@/modules/customer-registration/service";
import { TOP_LABELS } from "@/modules/quotation/top";

export const metadata: Metadata = { title: "Pendaftaran Customer" };

export default async function RegistrationListPage() {
  const user = await requireUser();
  const docs = await listDocuments(user, "CUSTOMER_REGISTRATION");
  return (
    <>
      <PageHeader
        eyebrow="Customer"
        title="Pendaftaran Customer"
        actions={user.role === "SSS" && <Link href="/customer-registrations/new" className="btn btn-primary">+ Daftarkan customer</Link>}
      >
        F-P-BIS-06-01. SSS mengisi dari dokumen legal customer; Leader SS » Finance menyetujui.
      </PageHeader>
      {docs.length === 0 ? (
        <div className="card py-10 text-center text-mute">Belum ada pendaftaran customer.</div>
      ) : (
        <div className="table-card">
          <table className="tbl min-w-[900px]">
            <thead>
              <tr>
                <th>Nomor</th>
                <th>Perusahaan</th>
                <th>Kota</th>
                <th>PIC</th>
                <th>TOP diminta</th>
                <th>Status</th>
                <th>Diperbarui</th>
                <th><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {docs.map((d) => {
                const data = parseRegistrationData(d.data);
                return (
                  <tr key={d.id}>
                    <td className="font-mono text-xs font-semibold whitespace-nowrap">{d.number ?? "Draf"}</td>
                    <td className="font-medium">{data.companyName}</td>
                    <td>{data.city}</td>
                    <td className="whitespace-nowrap">{data.picName}</td>
                    <td className="whitespace-nowrap">{TOP_LABELS[data.requestedTop]}</td>
                    <td><StatusBadge status={d.status} waitingFor={d.currentRole} type={d.type} sentAt={d.sentAt} archivedAt={d.archivedAt} /></td>
                    <td className="text-[13px] whitespace-nowrap text-mute">{formatDateTime(d.updatedAt)}</td>
                    <td className="text-right"><DetailLink href={`/customer-registrations/${d.id}`} label={d.number ?? "draf"} /></td>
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
