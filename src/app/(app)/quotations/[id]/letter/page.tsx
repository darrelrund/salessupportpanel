import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { companyProfile } from "@/lib/company";
import { formatDate, formatRupiah, todayIsoJakarta } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/roles";
import { PrintButton } from "@/components/print-button";
import { withVat, VAT_RATE } from "@/modules/quotation/pricing";
import { getQuotationForViewer } from "@/modules/quotation/queries";
import { parseQuotationData } from "@/modules/quotation/service";
import { TOP_LABELS } from "@/modules/quotation/top";
import { DELIVERY_LABELS } from "@/modules/shipping/schema";

export const metadata: Metadata = { title: "Quotation Letter" };

const Missing = ({ what }: { what: string }) => <span className="text-warn print:text-ink">[{what} belum diatur]</span>;

/**
 * Quotation Letter (F-P-BIS-01-01): surat penawaran dari snapshot Quotation, siap dicetak / disimpan sebagai PDF
 * lewat dialog cetak browser. Bertanda DRAF sampai Quotation disetujui. Tidak mengirim apa pun ke customer.
 */
export default async function QuotationLetterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const doc = await getQuotationForViewer(user, id);
  if (!doc) notFound();

  const data = parseQuotationData(doc.data);
  const company = companyProfile();
  const approved = doc.status === "APPROVED";
  const money = withVat(data.total);
  const letterDate = todayIsoJakarta(doc.approvedAt ?? doc.submittedAt ?? new Date());
  // Approver putaran terakhir (setelah pengembalian terakhir, bila ada).
  const lastReturn = doc.approvals.findLastIndex((a) => a.action === "RETURN");
  const approvers = doc.approvals.slice(lastReturn + 1).filter((a) => a.action === "APPROVE");
  const d = data.delivery;

  return (
    <div className="mx-auto flex w-full max-w-[860px] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={`/quotations/${doc.id}`} className="text-[13px] text-mute hover:text-ink">‹ Detail Quotation</Link>
        <div className="flex items-center gap-2">
          {!approved && <span className="pill pill-warn">Pratinjau · belum disetujui</span>}
          <PrintButton label="Cetak / simpan PDF" />
        </div>
      </div>

      <article className="relative overflow-hidden rounded-[var(--radius)] border border-line bg-card px-8 py-9 text-[13.5px] leading-relaxed text-ink shadow-[var(--shadow)] sm:px-12 print:border-0 print:p-0 print:shadow-none">
        {!approved && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="-rotate-[24deg] text-[110px] font-black tracking-[0.2em] text-ink/[0.06]">DRAF</span>
          </div>
        )}

        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-acc pb-4">
          <div>
            <div className="text-[18px] font-bold text-acc">{company.name}</div>
            <div className="text-[12px] text-mute">
              {company.address || <Missing what="Alamat" />}
              {company.phone && ` · ${company.phone}`}
              {company.email && ` · ${company.email}`}
            </div>
            {company.npwp && <div className="text-[12px] text-mute">NPWP {company.npwp}</div>}
          </div>
          <div className="text-right">
            <div className="text-[20px] font-bold tracking-wide">QUOTATION</div>
            <div className="font-mono text-[12.5px]">{doc.number ?? "Nomor diberikan saat diajukan"}</div>
            <div className="text-[12px] text-mute">F-P-BIS-01-01 · {formatDate(letterDate)}</div>
          </div>
        </header>

        <section className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <div className="text-[11.5px] font-semibold tracking-wide text-mute uppercase">Kepada</div>
            <div className="font-semibold">{data.customer.name}</div>
            <div>{data.customer.address}, {data.customer.city}</div>
            {data.pic.email && <div>Attn: {data.pic.email}</div>}
            {data.pic.cc.length > 0 && <div className="text-mute">Cc: {data.pic.cc.join(", ")}</div>}
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 self-start">
            <dt className="text-mute">Currency</dt>
            <dd>IDR (Rupiah)</dd>
            <dt className="text-mute">Term of payment</dt>
            <dd>{TOP_LABELS[data.top]}</dd>
            <dt className="text-mute">Validity</dt>
            <dd>{data.validityDays} hari</dd>
            <dt className="text-mute">Delivery time</dt>
            <dd>{data.deliveryTime || "—"}</dd>
            <dt className="text-mute">Pengiriman</dt>
            <dd>
              {d ? DELIVERY_LABELS[d.terms] : "—"}
              {d?.terms === "FRANCO" && d.city ? ` · ${d.city}` : ""}
              {d?.terms === "FOB" && d.handoverPoint ? ` · ${d.handoverPoint}` : ""}
            </dd>
          </dl>
        </section>

        <p className="mt-5">Dengan hormat, bersama ini kami sampaikan penawaran harga sebagai berikut:</p>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-[13px]">
            <thead>
              <tr className="border-y border-ink/70 text-left">
                <th className="py-1.5 pr-2 font-semibold">No</th>
                <th className="py-1.5 pr-2 font-semibold">Produk</th>
                <th className="py-1.5 pr-2 font-semibold">Kemasan</th>
                <th className="py-1.5 pr-2 text-right font-semibold">Qty</th>
                <th className="py-1.5 pr-2 text-right font-semibold">Harga / kemasan</th>
                <th className="py-1.5 text-right font-semibold">Jumlah</th>
              </tr>
            </thead>
            <tbody>
              {data.lines.map((l, i) => (
                <tr key={i} className="border-b border-line align-top">
                  <td className="py-1.5 pr-2 tabular-nums">{i + 1}</td>
                  <td className="py-1.5 pr-2">
                    {l.family} {l.variant}
                    <div className="font-mono text-[11.5px] text-mute">{l.code}</div>
                  </td>
                  <td className="py-1.5 pr-2 whitespace-nowrap">{l.uom}</td>
                  <td className="py-1.5 pr-2 text-right tabular-nums">{l.qty.toLocaleString("id-ID")}</td>
                  <td className="py-1.5 pr-2 text-right tabular-nums">{formatRupiah(l.netPrice)}</td>
                  <td className="py-1.5 text-right tabular-nums">{formatRupiah(l.subtotal)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="tabular-nums">
              <tr>
                <td colSpan={5} className="pt-2 pr-2 text-right">Subtotal</td>
                <td className="pt-2 text-right">{formatRupiah(money.subtotal)}</td>
              </tr>
              <tr>
                <td colSpan={5} className="pr-2 text-right">PPN {Math.round(VAT_RATE * 100)}%</td>
                <td className="text-right">{formatRupiah(money.vat)}</td>
              </tr>
              <tr className="font-bold">
                <td colSpan={5} className="border-t border-ink/70 pt-1 pr-2 text-right">Total</td>
                <td className="border-t border-ink/70 pt-1 text-right">{formatRupiah(money.grandTotal)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <section className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <div className="text-[11.5px] font-semibold tracking-wide text-mute uppercase">Additional term</div>
            <p className="whitespace-pre-line">{data.additionalTerms || "—"}</p>
            {data.notes && <p className="mt-2 whitespace-pre-line">{data.notes}</p>}
          </div>
          <div>
            <div className="text-[11.5px] font-semibold tracking-wide text-mute uppercase">Pembayaran ke rekening</div>
            {company.bank.account ? (
              <p>
                {company.bank.name} · <span className="font-mono">{company.bank.account}</span>
                <br />a.n. {company.bank.holder || company.name}
              </p>
            ) : (
              <Missing what="Rekening" />
            )}
          </div>
        </section>

        <section className="mt-8 grid gap-6 sm:grid-cols-2">
          <div>
            <div className="text-[11.5px] font-semibold tracking-wide text-mute uppercase">Created by</div>
            <div className="mt-6 font-semibold">{doc.createdBy.name}</div>
            <div className="text-[12px] text-mute">Sales Support</div>
          </div>
          <div>
            <div className="text-[11.5px] font-semibold tracking-wide text-mute uppercase">Approved by</div>
            {approved && approvers.length > 0 ? (
              <ul className="mt-6 flex flex-col gap-1">
                {approvers.map((a) => (
                  <li key={a.id}>
                    <span className="font-semibold">{a.actedBy.name}</span>
                    <span className="text-[12px] text-mute">
                      {" "}· {a.signFor ? `sign-for ${ROLE_LABELS[a.requiredRole]}` : ROLE_LABELS[a.requiredRole]} · {formatDate(todayIsoJakarta(a.createdAt))}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-6 text-mute">Menunggu approval</div>
            )}
          </div>
        </section>
        <p className="mt-6 text-[11.5px] text-mute">
          Approval tercatat secara elektronik di Sales Support Hub (pengganti tanda tangan basah).
        </p>
      </article>
    </div>
  );
}
