"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Role } from "@prisma/client";
import type { SideAlert } from "@/lib/side-stack/alerts";
import { Chevron, IconBell, IconClose, IconLogout, IconMenu, IconPlus, IconQueue, IconSearch } from "./icons";
import { NAV, QUICK_CREATE, isActiveHref } from "./nav";
import { ActionToolbar, ToolSep, toolBtn } from "./toolbar";
import { useDropdown } from "./use-dropdown";

type Props = {
  user: { name: string; email: string; role: Role; roleLabel: string };
  taskCount: number;
  /** Jumlah tugas yang lewat SLA (badge merah). */
  lateCount: number;
  alerts: SideAlert[];
  alertTotal: number;
  logoutAction: () => Promise<void>;
};

function initials(name: string) {
  return name
    .replace(/\(.*\)/, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

const panel = "absolute top-full z-40 mt-2 rounded-lg border border-line bg-card text-ink shadow-[0_12px_32px_rgb(15_30_26/0.16)]";
const TONE_DOT: Record<SideAlert["tone"], string> = { bad: "bg-bad", warn: "bg-warn", info: "bg-info" };

function CornerBadge({ n, tone }: { n: number; tone: "bad" | "acc" | "warn" }) {
  if (!n) return null;
  const cls = tone === "bad" ? "bg-[#f4a39b] text-[#3b1613]" : tone === "warn" ? "bg-[#f5b86a] text-[#36270f]" : "bg-bar-acc text-bar-acc-ink";
  return (
    <span className={`absolute -top-0.5 -right-0.5 min-w-[17px] rounded-full px-1 text-center text-[10.5px] leading-[17px] font-bold tabular-nums ${cls}`}>
      {n > 99 ? "99+" : n}
    </span>
  );
}

function SearchForm({ className = "", hotkey = false }: { className?: string; hotkey?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!hotkey) return;
    // Tekan "/" di mana saja (selain saat mengetik) untuk langsung mencari.
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || t.closest("input, textarea, select, [contenteditable=true]")) return;
      e.preventDefault();
      input.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [hotkey]);

  return (
    <form action="/search" role="search" className={`relative ${className}`}>
      <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-bar-mute">
        <IconSearch />
      </span>
      <input
        ref={input}
        type="search"
        name="q"
        minLength={2}
        required
        placeholder="Cari customer, dokumen…"
        aria-label="Cari customer, dokumen, atau produk"
        className="h-9 w-full rounded-md border border-white/10 bg-white/[0.07] pr-9 pl-9 text-[13.5px] text-white placeholder:text-bar-mute focus:border-bar-acc focus:bg-white/[0.12] focus:outline-none"
      />
      {hotkey && (
        <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-white/15 px-1.5 text-[11px] text-bar-mute">/</kbd>
      )}
    </form>
  );
}

/** "+ Baru ▾": dokumen yang boleh dibuat peran ini. Hak akses tetap dicek di server. */
function NewMenu({ role }: { role: Role }) {
  const dd = useDropdown();
  const items = QUICK_CREATE[role];
  if (!items?.length) return null;
  return (
    <div ref={dd.ref} className="relative">
      <button
        type="button"
        aria-expanded={dd.open}
        aria-haspopup="true"
        onClick={dd.toggle}
        className="flex h-9 items-center gap-1.5 rounded-md bg-bar-acc px-3 text-[13.5px] font-semibold whitespace-nowrap text-bar-acc-ink transition-colors hover:bg-bar-acc-hover focus-visible:outline-white"
      >
        <IconPlus />
        <span className="hidden sm:inline">Baru</span>
        <Chevron open={dd.open} />
      </button>
      {dd.open && (
        <div className={`${panel} left-0 w-[280px] p-1.5`}>
          <div className="px-3 pt-1.5 pb-1 text-[11px] font-semibold tracking-[0.08em] text-mute uppercase">Buat baru</div>
          {items.map((i) => (
            <Link key={i.href} href={i.href} onClick={dd.close} className="block rounded-md px-3 py-2 hover:bg-soft">
              <span className="block text-[13.5px] font-semibold">{i.label}</span>
              <span className="block text-[12px] text-mute">{i.description}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function AlertsMenu({ alerts, alertTotal }: Pick<Props, "alerts" | "alertTotal">) {
  const dd = useDropdown();
  const hasBad = alerts.some((a) => a.tone === "bad");
  return (
    <div ref={dd.ref} className="relative">
      <button
        type="button"
        aria-expanded={dd.open}
        aria-haspopup="true"
        aria-label={`Pesan & alarm, ${alertTotal}`}
        title="Pesan & alarm"
        onClick={dd.toggle}
        className={`${toolBtn} ${dd.open ? "bg-white/[0.1] text-white" : ""}`}
      >
        <IconBell />
        <CornerBadge n={alertTotal} tone={hasBad ? "bad" : "warn"} />
      </button>
      {dd.open && (
        <div className={`${panel} right-0 w-[340px] overflow-hidden`}>
          <div className="flex items-center justify-between border-b border-line bg-head px-3 py-2.5">
            <span className="text-[13px] font-semibold">Pesan & alarm</span>
            <span className="text-[12px] text-mute">{alertTotal} peringatan</span>
          </div>
          {alerts.length === 0 ? (
            <p className="px-3 py-4 text-[13px] text-mute">Tidak ada peringatan. Semua tugas dalam SLA.</p>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
              {alerts.map((a) => (
                <li key={a.key}>
                  <Link href={a.href} onClick={dd.close} className="flex gap-2.5 px-3 py-2.5 hover:bg-soft">
                    <span aria-hidden="true" className={`mt-[7px] h-2 w-2 flex-none rounded-full ${TONE_DOT[a.tone]}`} />
                    <span className="min-w-0">
                      <span className="block text-[13px] leading-snug font-semibold">{a.title}</span>
                      <span className="block truncate text-[12px] text-mute">{a.detail}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/tasks" onClick={dd.close} className="block border-t border-line px-3 py-2 text-[12.5px] font-medium text-acc hover:bg-soft">
            Buka antrean tugas →
          </Link>
        </div>
      )}
    </div>
  );
}

function UserMenu({ user, logoutAction }: Pick<Props, "user" | "logoutAction">) {
  const dd = useDropdown();
  return (
    <div ref={dd.ref} className="relative">
      <button
        type="button"
        aria-expanded={dd.open}
        aria-haspopup="true"
        aria-label={`Akun ${user.name}`}
        onClick={dd.toggle}
        className="flex h-9 items-center gap-1.5 rounded-md pr-2 pl-1.5 transition-colors hover:bg-white/[0.08] focus-visible:outline-bar-acc"
      >
        <span aria-hidden="true" className="grid h-7 w-7 place-items-center rounded-full bg-bar-2 ring-1 ring-white/15 text-[11px] font-semibold text-white">
          {initials(user.name)}
        </span>
        <span className="hidden text-left leading-tight xl:block">
          <span className="block max-w-[140px] truncate text-[13px] font-semibold text-white">{user.name}</span>
          <span className="block text-[11px] text-bar-mute">{user.roleLabel}</span>
        </span>
        <Chevron open={dd.open} />
      </button>
      {dd.open && (
        <div className={`${panel} right-0 w-[260px] p-1.5`}>
          <div className="px-3 py-2">
            <div className="text-[13.5px] font-semibold">{user.name}</div>
            <div className="truncate text-[12px] text-mute">{user.email}</div>
            <span className="pill pill-acc mt-1.5">{user.roleLabel}</span>
          </div>
          <div className="my-1 border-t border-line" />
          <form action={logoutAction}>
            <button type="submit" className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-[13.5px] text-bad hover:bg-bad-soft">
              <IconLogout /> Keluar
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/** Menu HP (< 1024 px): Cockpit tidak tampil, jadi semua menu ada di sini. */
function MobileMenu({ pathname, role, onClose, logoutAction }: { pathname: string; role: Role; onClose: () => void; logoutAction: () => Promise<void> }) {
  const quick = QUICK_CREATE[role] ?? [];
  return (
    <div className="border-t border-white/[0.08] bg-bar px-4 pt-3 pb-4 lg:hidden">
      <SearchForm className="mb-3 md:hidden" />
      {NAV.map((g) => (
        <div key={g.key} className="mb-2">
          <div className="px-2 pt-2 pb-1 text-[11px] font-semibold tracking-[0.08em] text-bar-mute uppercase">{g.label}</div>
          <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-2">
            {g.items.map((item) => {
              const current = isActiveHref(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  aria-current={current ? "page" : undefined}
                  className={`flex items-center gap-2.5 rounded-md px-2 py-2 text-sm ${current ? "bg-bar-2 text-white" : "hover:bg-white/[0.06]"}`}
                >
                  <span className="opacity-85">{item.icon}</span>
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
      {quick.length > 0 && (
        <div className="mb-2">
          <div className="px-2 pt-2 pb-1 text-[11px] font-semibold tracking-[0.08em] text-bar-mute uppercase">Buat baru</div>
          <div className="flex flex-wrap gap-2 px-2">
            {quick.map((q) => (
              <Link key={q.href} href={q.href} onClick={onClose} className="rounded-md border border-white/15 px-3 py-1.5 text-[13px] hover:bg-white/[0.06]">
                + {q.label}
              </Link>
            ))}
          </div>
        </div>
      )}
      <form action={logoutAction} className="mt-3 border-t border-white/[0.08] pt-3">
        <button type="submit" className="flex items-center gap-2 rounded-md px-2 py-2 text-sm text-[#f4a39b] hover:bg-white/[0.06]">
          <IconLogout /> Keluar
        </button>
      </form>
    </div>
  );
}

/**
 * Top bar ala toolbar SAP B1: + Baru, toolbar aksi kontekstual (refresh, ⏮ ◀ ▶ ⏭, cari di daftar, cetak, salin tautan,
 * bantuan), lalu pencarian global, alarm, antrean tugas, dan akun. Navigasi modul ada di Cockpit kiri.
 */
export function AppBar({ user, taskCount, lateCount, alerts, alertTotal, logoutAction }: Props) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const onTasks = isActiveHref(pathname, "/tasks");

  return (
    <header className="sticky top-0 z-30 bg-bar text-bar-ink shadow-[0_1px_0_rgb(0_0_0/0.2)] print:hidden">
      <div className="flex h-14 items-center gap-1 px-3 sm:px-4">
        <button
          type="button"
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
          onClick={() => setMobileOpen((o) => !o)}
          className={`${toolBtn} lg:hidden`}
        >
          {mobileOpen ? <IconClose /> : <IconMenu />}
        </button>
        <Link href="/overview" title="Sales Support Hub · Overview" className="mr-2 flex items-center gap-2.5 rounded-md py-1 pr-1 focus-visible:outline-bar-acc">
          <span
            aria-hidden="true"
            className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-gradient-to-br from-[#2fa889] to-[#0e6b5a] text-[11px] font-bold tracking-wide text-white"
          >
            GCI
          </span>
          <span className="hidden leading-tight 2xl:block">
            <span className="block text-[14px] font-bold text-white">Sales Support Hub</span>
            <span className="block text-[11px] text-bar-mute">Green Chemicals Indonesia</span>
          </span>
        </Link>

        <NewMenu role={user.role} />
        <div className="hidden items-center md:flex">
          <ToolSep />
          <ActionToolbar />
        </div>

        <div className="ml-auto flex items-center gap-1">
          <SearchForm className="mr-1 hidden w-[200px] md:block xl:w-[280px]" hotkey />
          <AlertsMenu alerts={alerts} alertTotal={alertTotal} />
          <Link
            href="/tasks"
            aria-label={`Antrean tugas, ${taskCount} tugas`}
            title="Antrean tugas"
            aria-current={onTasks ? "page" : undefined}
            className={`${toolBtn} ${onTasks ? "bg-bar-2 text-white shadow-[inset_0_-2px_0_var(--bar-acc)]" : ""}`}
          >
            <IconQueue />
            <CornerBadge n={taskCount} tone={lateCount > 0 ? "bad" : "acc"} />
          </Link>
          <ToolSep />
          <UserMenu user={user} logoutAction={logoutAction} />
        </div>
      </div>
      {mobileOpen && <MobileMenu pathname={pathname} role={user.role} onClose={() => setMobileOpen(false)} logoutAction={logoutAction} />}
    </header>
  );
}
