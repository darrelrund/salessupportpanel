import { prisma } from "@/lib/db";
import { periodOf } from "@/lib/numbering/format";

type Row = { key: string; label: string; count: number; value: number; approved: number };

const totalOf = (data: unknown) => {
  const t = (data as { total?: unknown } | null)?.total;
  return typeof t === "number" ? t : 0;
};
const customerOf = (data: unknown) => {
  const c = (data as { customer?: { id?: string; name?: string } } | null)?.customer;
  return { id: c?.id ?? "-", name: c?.name ?? "-" };
};
const isSpecial = (data: unknown) => ((data as { specialReasons?: unknown[] } | null)?.specialReasons?.length ?? 0) > 0;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/**
 * Kinerja quotation dari data aplikasi (bukan mock): hanya quotation yang sudah diajukan.
 * Waktu approval = dari diajukan (submittedAt) sampai approval terakhir, untuk quotation yang disetujui.
 */
export async function getQuotationPerformance() {
  const docs = await prisma.document.findMany({
    where: { type: "QUOTATION", status: { not: "DRAFT" } },
    select: {
      status: true,
      data: true,
      submittedAt: true,
      createdBy: { select: { id: true, name: true } },
      approvals: { select: { action: true, createdAt: true }, orderBy: { createdAt: "asc" } },
    },
  });

  const bump = (map: Map<string, Row>, key: string, label: string, value: number, approved: boolean) => {
    const r = map.get(key) ?? { key, label, count: 0, value: 0, approved: 0 };
    r.count += 1;
    r.value += value;
    if (approved) r.approved += 1;
    map.set(key, r);
  };

  const byMonth = new Map<string, Row>();
  const byCreator = new Map<string, Row>();
  const byCustomer = new Map<string, Row>();
  const approvalHours: number[] = [];
  let value = 0;
  let special = 0;

  for (const d of docs) {
    const v = totalOf(d.data);
    const approved = d.status === "APPROVED";
    value += v;
    if (isSpecial(d.data)) special += 1;
    if (d.submittedAt) {
      const { year, month } = periodOf(d.submittedAt);
      bump(byMonth, `${year}-${month}`, `${MONTHS[Number(month) - 1]} ${year}`, v, approved);
    }
    bump(byCreator, d.createdBy.id, d.createdBy.name, v, approved);
    const c = customerOf(d.data);
    bump(byCustomer, c.id, c.name, v, approved);
    const lastApprove = d.approvals.filter((a) => a.action === "APPROVE").at(-1);
    if (approved && d.submittedAt && lastApprove) {
      approvalHours.push((lastApprove.createdAt.getTime() - d.submittedAt.getTime()) / 36e5);
    }
  }

  const approvedCount = docs.filter((d) => d.status === "APPROVED").length;
  const rejectedCount = docs.filter((d) => d.status === "REJECTED").length;
  const decided = approvedCount + rejectedCount;
  const sortByValue = (m: Map<string, Row>) => [...m.values()].sort((a, b) => b.value - a.value);

  return {
    submitted: docs.length,
    value,
    approvedCount,
    rejectedCount,
    inReview: docs.filter((d) => d.status === "IN_REVIEW").length,
    approvalRate: decided > 0 ? approvedCount / decided : null,
    avgApprovalHours: approvalHours.length ? approvalHours.reduce((a, b) => a + b, 0) / approvalHours.length : null,
    specialShare: docs.length ? special / docs.length : null,
    byMonth: [...byMonth.values()].sort((a, b) => a.key.localeCompare(b.key)),
    byCreator: sortByValue(byCreator),
    byCustomer: sortByValue(byCustomer).slice(0, 10),
  };
}
