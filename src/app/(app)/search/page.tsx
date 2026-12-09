import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { DOC_TYPES, documentHref } from "@/lib/documents/registry";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { globalSearch, MIN_QUERY } from "@/lib/search";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { RFQ_STATUS_LABELS, RFQ_STATUS_STYLES } from "@/modules/rfq/rules";

export const metadata: Metadata = { title: "Pencarian" };

function Section({ title, count, more, children }: { title: string; count: number; more?: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <section className="table-card">
      <div className="flex items-center justify-between gap-2 border-b border-line bg-head px-4 py-2.5">
        <h2 className="section-title">
          {title} <span className="ml-1 rounded-full bg-card px-1.5 py-px text-[11px] text-ink tabular-nums">{count}</span>
        </h2>
        {more && (
          <Link href={more.href} className="text-[12.5px] font-medium text-acc hover:underline">
            {more.label} →
          </Link>
        )}
      </div>
      {count === 0 ? <p className="px-4 py-3 text-[13px] text-mute">Tidak ada yang cocok.</p> : <ul className="divide-y divide-line">{children}</ul>}
    </section>
  );
}

function Row({ href, title, meta, right }: { href: string; title: React.ReactNode; meta: React.ReactNode; right?: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-soft">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-semibold">{title}</span>
          <span className="block truncate text-[12px] text-mute">{meta}</span>
        </span>
        {right}
      </Link>
    </li>
  );
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const { q = "" } = await searchParams;
  const result = await globalSearch(user, q);
  const total = result ? result.customerTotal + result.productTotal + result.documents.length + result.rfqs.length : 0;

  return (
    <>
      <PageHeader eyebrow="Pencarian" title={result ? <>Hasil untuk “{result.query}”</> : "Cari di Sales Support Hub"}>
        Customer & produk dari Odoo, serta Quotation, RFQ, PO, Credit Limit, dan Pendaftaran Customer yang bisa Anda lihat.
      </PageHeader>

      <form action="/search" role="search" className="flex max-w-xl gap-2">
        <input type="search" name="q" defaultValue={q} minLength={MIN_QUERY} required autoFocus placeholder="Nama customer, nomor dokumen, kode produk, NPWP…" aria-label="Kata kunci" className="input" />
        <button type="submit" className="btn btn-primary">Cari</button>
      </form>

      {!result ? (
        <p className="text-[13.5px] text-mute">Ketik minimal {MIN_QUERY} karakter. Contoh: nama customer, “QUO/2026”, kode produk, atau NPWP.</p>
      ) : (
        <>
          <p className="text-[13px] text-mute">{total === 0 ? "Tidak ada hasil. Coba kata kunci lain." : `${total} hasil ditemukan.`}</p>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Section title="Dokumen" count={result.documents.length}>
              {result.documents.map((d) => (
                <Row
                  key={d.id}
                  href={documentHref(d)}
                  title={d.title}
                  meta={
                    <>
                      {DOC_TYPES[d.type].label} · <span className="font-mono">{d.number ?? "Draf"}</span> · {d.createdBy.name} · {formatDateTime(d.updatedAt)}
                    </>
                  }
                  right={<StatusBadge status={d.status} waitingFor={d.currentRole} type={d.type} sentAt={d.sentAt} archivedAt={d.archivedAt} />}
                />
              ))}
            </Section>

            <Section title="Customer" count={result.customerTotal} more={result.customerTotal > result.customers.length ? { href: `/customers?q=${encodeURIComponent(result.query)}`, label: "Lihat semua" } : undefined}>
              {result.customers.map((c) => (
                <Row
                  key={c.id}
                  href={`/customers/${c.id}`}
                  title={c.name}
                  meta={
                    <>
                      <span className="font-mono">{c.id}</span> · {c.city}
                      {c.npwp ? ` · NPWP ${c.npwp}` : ""}
                    </>
                  }
                  right={<span className="text-[12px] whitespace-nowrap text-mute tabular-nums">Limit {formatRupiah(c.creditLimit)}</span>}
                />
              ))}
            </Section>

            <Section title="RFQ" count={result.rfqs.length}>
              {result.rfqs.map((r) => (
                <Row
                  key={r.id}
                  href={`/rfq/${r.id}`}
                  title={(r.data as { customer?: { name?: string } }).customer?.name ?? r.number}
                  meta={
                    <>
                      <span className="font-mono">{r.number}</span> · dari {r.requestedBy.name} · {formatDateTime(r.createdAt)}
                    </>
                  }
                  right={<span className={`pill ${RFQ_STATUS_STYLES[r.status]}`}>{RFQ_STATUS_LABELS[r.status]}</span>}
                />
              ))}
            </Section>

            <Section title="Produk" count={result.productTotal} more={{ href: `/products?q=${encodeURIComponent(result.query)}`, label: "Buka di Daftar Produk" }}>
              {result.products.map((p) => (
                <Row
                  key={p.id}
                  href={`/products?q=${encodeURIComponent(p.code)}`}
                  title={p.name}
                  meta={
                    <>
                      <span className="font-mono">{p.code}</span> · {p.family} · {p.packagings.length} kemasan
                    </>
                  }
                  right={<span className="text-[12.5px] font-semibold whitespace-nowrap tabular-nums">{formatRupiah(p.pricePerLiter)}/L</span>}
                />
              ))}
            </Section>
          </div>
        </>
      )}
    </>
  );
}
