"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Chevron } from "./icons";
import { NAV, findSection, isActiveHref, subPageLabel } from "./nav";
import { useDropdown } from "./use-dropdown";

/** Dropdown pindah section: semua menu, dikelompokkan per modul, modul aktif di atas. */
function SectionSwitcher({ label, groupKey }: { label: string; groupKey: string | null }) {
  const pathname = usePathname();
  const dd = useDropdown();
  const groups = [...NAV].sort((a, b) => Number(b.key === groupKey) - Number(a.key === groupKey));
  return (
    <div ref={dd.ref} className="relative">
      <button
        type="button"
        aria-expanded={dd.open}
        aria-haspopup="true"
        onClick={dd.toggle}
        title="Pindah ke section lain"
        className={`-mx-1 flex h-8 items-center gap-1.5 rounded-md border px-2.5 font-semibold transition-colors ${
          dd.open ? "border-acc bg-acc-soft text-acc" : "border-line bg-card hover:border-acc hover:text-acc"
        }`}
      >
        {label}
        <Chevron open={dd.open} />
      </button>
      {dd.open && (
        <div className="absolute top-full left-0 z-40 mt-1.5 max-h-[70vh] w-[300px] overflow-y-auto rounded-lg border border-line bg-card p-1.5 shadow-[0_12px_32px_rgb(15_30_26/0.16)]">
          {groups.map((g) => (
            <div key={g.key} className="mb-1 last:mb-0">
              <div className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-[0.08em] text-mute uppercase">{g.label}</div>
              {g.items.map((item) => {
                const current = isActiveHref(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={dd.close}
                    aria-current={current ? "page" : undefined}
                    className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13.5px] ${
                      current ? "bg-acc-soft font-semibold text-acc" : "hover:bg-soft"
                    }`}
                  >
                    <span className={current ? "" : "text-mute"}>{item.icon}</span>
                    <span className="flex-1">{item.label}</span>
                    {current && <span aria-hidden="true" className="text-xs">●</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Baris konteks di bawah menu bar: modul › section (dropdown pindah section) › halaman. */
export function ContextBar() {
  const pathname = usePathname();
  const section = findSection(pathname);
  const sub = section ? subPageLabel(pathname, section.item) : null;
  const fallback = pathname.startsWith("/search") ? "Pencarian" : "Menu";

  return (
    <div className="border-b border-line bg-card print:hidden">
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-1.5 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2.5 text-[13.5px] whitespace-nowrap">
          {section && <span className="hidden text-mute sm:inline">{section.group.label}</span>}
          {section && <span aria-hidden="true" className="hidden text-mute/60 sm:inline">›</span>}
          <SectionSwitcher label={section?.item.label ?? fallback} groupKey={section?.group.key ?? null} />
          {sub && section && (
            <>
              <span aria-hidden="true" className="text-mute/60">›</span>
              <span className="truncate font-medium text-ink">{sub}</span>
            </>
          )}
        </nav>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-warn-soft px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap text-warn">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
          Data contoh · Odoo belum terhubung
        </span>
      </div>
    </div>
  );
}
