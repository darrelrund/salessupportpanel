"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Chevron, IconPanel } from "./icons";
import { NAV, isActiveHref } from "./nav";
import { useStoredState } from "./use-stored-state";

const PANEL_H = "print:hidden sticky top-14 h-[calc(100vh-3.5rem)] md:h-[calc(100vh-3.5rem-1.75rem)]";

function Badge({ count, late }: { count: number; late: boolean }) {
  if (!count) return null;
  return (
    <span className={`rounded-full px-1.5 text-[11px] leading-[18px] font-semibold tabular-nums ${late ? "bg-bad text-card" : "bg-acc text-acc-ink"}`}>
      {count}
    </span>
  );
}

/**
 * Panel kiri "Cockpit" (gaya SAP B1 "Mit cockpit"): menu bertumpuk per modul, tiap modul bisa diciutkan,
 * dan seluruh panel bisa dikecilkan menjadi rel ikon. Pilihan disimpan per browser.
 */
export function CockpitPanel({ taskCount, lateCount }: { taskCount: number; lateCount: number }) {
  const pathname = usePathname();
  const [panel, setPanel] = useStoredState("ssh.panel.left");
  const [closedRaw, setClosed] = useStoredState("ssh.cockpit.closed");
  const closed = new Set((closedRaw ?? "").split(",").filter(Boolean));
  const toggleGroup = (key: string) => {
    const next = new Set(closed);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setClosed([...next].join(",") || null);
  };
  const badgeFor = (href: string) => (href === "/tasks" ? <Badge count={taskCount} late={lateCount > 0} /> : null);

  if (panel === "closed") {
    return (
      <aside aria-label="Cockpit (diciutkan)" className={`${PANEL_H} hidden w-12 flex-none flex-col items-center gap-1 overflow-y-auto border-r border-line bg-card py-2 lg:flex`}>
        <button
          type="button"
          onClick={() => setPanel(null)}
          title="Buka panel Cockpit"
          aria-label="Buka panel Cockpit"
          className="mb-1 grid h-8 w-8 place-items-center rounded-md text-mute hover:bg-soft hover:text-ink"
        >
          <IconPanel side="left" />
        </button>
        {NAV.map((g, gi) => (
          <div key={g.key} className="flex flex-col items-center gap-0.5">
            {gi > 0 && <span aria-hidden="true" className="my-1 h-px w-6 bg-line" />}
            {g.items.map((item) => {
              const active = isActiveHref(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className={`relative grid h-8 w-8 place-items-center rounded-md ${active ? "bg-acc-soft text-acc" : "text-mute hover:bg-soft hover:text-ink"}`}
                >
                  {item.icon}
                  {item.href === "/tasks" && taskCount > 0 && (
                    <span aria-hidden="true" className={`absolute top-1 right-1 h-2 w-2 rounded-full ring-2 ring-card ${lateCount > 0 ? "bg-bad" : "bg-acc"}`} />
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </aside>
    );
  }

  return (
    <aside aria-label="Cockpit" className={`${PANEL_H} hidden w-[232px] flex-none flex-col border-r border-line bg-card lg:flex`}>
      <div className="flex h-11 flex-none items-center justify-between border-b border-line pr-2 pl-4">
        <span className="text-[12px] font-semibold tracking-[0.08em] text-mute uppercase">Cockpit</span>
        <button
          type="button"
          onClick={() => setPanel("closed")}
          title="Ciutkan panel"
          aria-label="Ciutkan panel Cockpit"
          className="grid h-7 w-7 place-items-center rounded-md text-mute hover:bg-soft hover:text-ink"
        >
          <IconPanel side="left" />
        </button>
      </div>
      <nav aria-label="Menu cockpit" className="flex-1 overflow-y-auto py-1.5">
        {NAV.map((g) => {
          const open = !closed.has(g.key);
          const hasActive = g.items.some((i) => isActiveHref(pathname, i.href));
          return (
            <div key={g.key} className="border-b border-line/70 last:border-b-0">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => toggleGroup(g.key)}
                className="flex w-full items-center gap-2 px-4 py-2 text-left text-[13px] font-semibold hover:bg-soft"
              >
                <span className="flex-1">{g.label}</span>
                {!open && hasActive && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-acc" />}
                <span className="text-mute">
                  <Chevron open={open} />
                </span>
              </button>
              {open && (
                <ul className="pb-1.5">
                  {g.items.map((item) => {
                    const active = isActiveHref(pathname, item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          className={`mx-2 flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-[13.5px] transition-colors ${
                            active ? "bg-acc-soft font-semibold text-acc shadow-[inset_3px_0_0_var(--acc)]" : "text-ink hover:bg-soft"
                          }`}
                        >
                          <span className={active ? "" : "text-mute"}>{item.icon}</span>
                          <span className="flex-1 truncate">{item.label}</span>
                          {badgeFor(item.href)}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
