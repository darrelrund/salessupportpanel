import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { visibilityFilter } from "@/lib/documents/queries";
import { PageHeader } from "@/components/page-header";
import { FORMS } from "@/modules/forms/definitions";

export const metadata: Metadata = { title: "Formulir" };

export default async function FormsOverviewPage() {
  const user = await requireUser();
  const counts = await prisma.document.groupBy({
    by: ["type"],
    where: { type: { in: FORMS.map((f) => f.type) }, status: { in: ["DRAFT", "IN_REVIEW", "RETURNED"] }, ...visibilityFilter(user) },
    _count: true,
  });
  const open = new Map(counts.map((c) => [c.type, c._count]));
  return (
    <>
      <PageHeader eyebrow="Formulir" title="Formulir online">
        Formulir SOP Departemen Bisnis: nomor otomatis saat diajukan, approval manual berurutan, dan bagian yang diisi
        approver di gilirannya.
      </PageHeader>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {FORMS.map((f) => (
          <section key={f.code} className="card flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-xs text-mute">{f.formNumber}</span>
              {(open.get(f.type) ?? 0) > 0 && <span className="pill pill-warn">{open.get(f.type)} belum selesai</span>}
            </div>
            <h2 className="text-[15px] font-semibold">
              <Link href={`/forms/${f.code}`} className="hover:text-acc hover:underline">{f.title}</Link>
            </h2>
            <p className="text-[13px] text-mute">{f.description}</p>
            <p className="text-[12.5px] text-mute">
              Jalur: <span className="text-ink">{f.chainLabel}</span> · {f.sop}
            </p>
            <div className="mt-auto flex gap-2 pt-2">
              <Link href={`/forms/${f.code}`} className="btn btn-sm">Daftar</Link>
              {f.creatorRoles.includes(user.role) && <Link href={`/forms/${f.code}/new`} className="btn btn-sm btn-primary">+ Buat</Link>}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
