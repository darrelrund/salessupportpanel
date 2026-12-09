"use client";

import Link from "next/link";
import type { SideAlert } from "@/lib/side-stack/alerts";
import type { OpenDocRow } from "@/lib/side-stack";
import { Chevron, IconBell, IconCard, IconFolder, IconInbox, IconPanel, IconQuotation, IconReceipt, IconUserPlus } from "./icons";
import { useStoredState } from "./use-stored-state";

const PANEL_H = "print:hidden sticky top-14 h-[calc(100vh-3.5rem)] md:h-[calc(100vh-3.5rem-1.75rem)]";

const DOC_ICON: Partial<Record<OpenDocRow["key"], React.ReactNode>> = {
  RFQ: <IconInbox />,
  QUOTATION: <IconQuotation />,
  PURCHASE_ORDER: <IconReceipt />,
  CREDIT_LIMIT: <IconCard />,
  CUSTOMER_REGISTRATION: <IconUserPlus />,
};

const TONE_DOT: Record<SideAlert["tone"], string> = { bad: "bg-bad", warn: "bg-warn", info: "bg-info" };

type Props = { openDocs: OpenDocRow[]; alerts: SideAlert[]; alertTotal: number };

/** Satu widget bertumpuk dengan judul + tombol ciutkan (seperti widget cockpit SAP B1). */
function Widget({
  id,
  icon,
  title,
  badge,
  footer,
  children,
}: {
  id: string;
  icon: React.ReactNode;
  title: string;
  badge?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [state, setState] = useStoredState(`ssh.widget.${id}`);
  const open = state !== "min";
  return (
    <section className="overflow-hidden rounded-lg border border-line bg-card shadow-[var(--shadow)]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setState(open ? "min" : null)}
        className="flex w-full items-center gap-2 border-b border-line bg-head px-3 py-2.5 text-left hover:bg-soft"
      >
        <span className="text-acc">{icon}</span>
        <h2 className="flex-1 text-[13px] font-semibold">{title}</h2>
        {badge}
        <span className="text-mute">
          <Chevron open={open} />
        </span>
      </button>
      {open && (
        <>
          {children}
          {footer}
        </>
      )}
    </section>
  );
}

function CountBadge({ n, tone }: { n: number; tone: "bad" | "acc" | "plain" }) {
  const cls = tone === "bad" ? "bg-bad text-card" : tone === "acc" ? "bg-acc text-acc-ink" : "bg-soft text-mute";
  return <span className={`rounded-full px-1.5 text-[11px] leading-[18px] font-semibold tabular-nums ${cls}`}>{n}</span>;
}

/**
 * Panel kanan (gaya SAP B1 "Åbne bilag" + "Meddelelser og alarmer"): dokumen terbuka per jenis dan pesan & alarm.
 * Default terbuka di layar ≥ 1720 px (supaya tabel tetap lega) dan berupa rel ikon di layar lebih kecil; pilihan pengguna disimpan per browser.
 */
export function InfoPanel({ openDocs, alerts, alertTotal }: Props) {
  const [pref, setPref] = useStoredState("ssh.panel.right");
  const totalOpen = openDocs.reduce((s, d) => s + d.open, 0);
  const hasBad = alerts.some((a) => a.tone === "bad");

  // null = otomatis (lebar layar), "open" / "closed" = pilihan pengguna.
  const panelCls = pref === "open" ? "hidden lg:flex" : pref === "closed" ? "hidden" : "hidden min-[1720px]:flex";
  const railCls = pref === "open" ? "hidden" : pref === "closed" ? "hidden lg:flex" : "hidden lg:flex min-[1720px]:hidden";

  return (
    <>
      <aside aria-label="Dokumen & alarm (diciutkan)" className={`${PANEL_H} ${railCls} w-12 flex-none flex-col items-center gap-1 border-l border-line bg-card py-2`}>
        <button
          type="button"
          onClick={() => setPref("open")}
          title="Buka panel Dokumen & alarm"
          aria-label="Buka panel Dokumen & alarm"
          className="mb-1 grid h-8 w-8 place-items-center rounded-md text-mute hover:bg-soft hover:text-ink"
        >
          <IconPanel side="right" />
        </button>
        <button type="button" onClick={() => setPref("open")} title={`${totalOpen} dokumen terbuka`} className="relative grid h-8 w-8 place-items-center rounded-md text-mute hover:bg-soft hover:text-ink">
          <IconFolder />
          {totalOpen > 0 && <span className="absolute -top-0.5 -right-1 rounded-full bg-acc px-1 text-[10px] leading-[15px] font-semibold text-acc-ink tabular-nums">{totalOpen}</span>}
        </button>
        <button type="button" onClick={() => setPref("open")} title={`${alertTotal} pesan & alarm`} className="relative grid h-8 w-8 place-items-center rounded-md text-mute hover:bg-soft hover:text-ink">
          <IconBell />
          {alertTotal > 0 && (
            <span className={`absolute -top-0.5 -right-1 rounded-full px-1 text-[10px] leading-[15px] font-semibold tabular-nums ${hasBad ? "bg-bad text-card" : "bg-warn text-card"}`}>{alertTotal}</span>
          )}
        </button>
      </aside>

      <aside aria-label="Dokumen & alarm" className={`${PANEL_H} ${panelCls} w-[288px] flex-none flex-col gap-3 overflow-y-auto border-l border-line bg-bg p-3`}>
        <div className="flex items-center justify-between pl-1">
          <span className="text-[12px] font-semibold tracking-[0.08em] text-mute uppercase">Ringkasan saya</span>
          <button
            type="button"
            onClick={() => setPref("closed")}
            title="Ciutkan panel"
            aria-label="Ciutkan panel Dokumen & alarm"
            className="grid h-7 w-7 place-items-center rounded-md text-mute hover:bg-card hover:text-ink"
          >
            <IconPanel side="right" />
          </button>
        </div>

        <Widget id="docs" icon={<IconFolder />} title="Dokumen terbuka" badge={<CountBadge n={totalOpen} tone="plain" />}>
          <ul className="divide-y divide-line">
            {openDocs.map((d) => (
              <li key={d.key}>
                <Link href={d.href} className="flex items-center gap-2.5 px-3 py-2 text-[13px] hover:bg-soft">
                  <span className="text-mute">{DOC_ICON[d.key] ?? <IconFolder />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{d.label}</span>
                    {d.mine > 0 && <span className="block text-[11.5px] font-medium text-acc">{d.mine} perlu aksi Anda</span>}
                  </span>
                  <span className={`text-[13px] font-semibold tabular-nums ${d.open ? "" : "text-mute"}`}>{d.open}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-3 py-2 text-[11.5px] text-mute">Terbuka = draf, dalam review, atau disetujui tapi belum diarsip.</p>
        </Widget>

        <Widget
          id="alerts"
          icon={<IconBell />}
          title="Pesan & alarm"
          badge={alertTotal > 0 ? <CountBadge n={alertTotal} tone={hasBad ? "bad" : "acc"} /> : undefined}
          footer={
            <Link href="/tasks" className="block border-t border-line px-3 py-2 text-[12.5px] font-medium text-acc hover:bg-soft">
              Buka antrean tugas →
            </Link>
          }
        >
          {alerts.length === 0 ? (
            <p className="px-3 py-3 text-[13px] text-mute">Tidak ada peringatan. Semua tugas dalam SLA.</p>
          ) : (
            <ul className="divide-y divide-line">
              {alerts.map((a) => (
                <li key={a.key}>
                  <Link href={a.href} className="flex gap-2.5 px-3 py-2 hover:bg-soft">
                    <span aria-hidden="true" className={`mt-[7px] h-2 w-2 flex-none rounded-full ${TONE_DOT[a.tone]}`} />
                    <span className="min-w-0">
                      <span className="block text-[13px] leading-snug font-semibold">{a.title}</span>
                      <span className="block truncate text-[11.5px] text-mute" title={a.detail}>{a.detail}</span>
                    </span>
                  </Link>
                </li>
              ))}
              {alertTotal > alerts.length && <li className="px-3 py-2 text-[12px] text-mute">+{alertTotal - alerts.length} lainnya di antrean tugas</li>}
            </ul>
          )}
        </Widget>
      </aside>
    </>
  );
}
