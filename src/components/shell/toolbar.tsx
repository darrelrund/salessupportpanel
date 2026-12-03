"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { RecordNav } from "@/lib/record-nav/position";
import { IconFilter, IconFirst, IconHelp, IconLast, IconLink, IconNext, IconPrev, IconPrint, IconRefresh } from "./icons";
import { useDropdown } from "./use-dropdown";

export const toolBtn =
  "relative grid h-9 w-9 place-items-center rounded-md text-side-ink transition-colors hover:bg-white/[0.1] hover:text-white focus-visible:outline-[#3db89d] disabled:pointer-events-none disabled:opacity-30";

export const ToolSep = () => <span aria-hidden="true" className="mx-1 h-5 w-px flex-none bg-white/15" />;

const isTyping = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable=true]");

/** Tombol ikon toolbar: Link bila ada tujuan, selain itu tombol nonaktif. */
function NavButton({ href, label, children }: { href: string | null; label: string; children: React.ReactNode }) {
  if (!href) {
    return (
      <button type="button" disabled aria-label={label} title={label} className={toolBtn}>
        {children}
      </button>
    );
  }
  return (
    <Link href={href} aria-label={label} title={label} className={toolBtn}>
      {children}
    </Link>
  );
}

/** ⏮ ◀ posisi ▶ ⏭: pindah antar dokumen dengan urutan yang sama seperti halaman daftarnya. */
function RecordNavigator() {
  const pathname = usePathname();
  const router = useRouter();
  const [nav, setNav] = useState<RecordNav | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/record-nav?path=${encodeURIComponent(pathname)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: RecordNav | null) => alive && setNav(d))
      .catch(() => alive && setNav(null));
    return () => {
      alive = false;
    };
  }, [pathname]);

  // Pintasan: [ = sebelumnya, ] = berikutnya.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "[" && nav?.prev) router.push(nav.prev);
      if (e.key === "]" && nav?.next) router.push(nav.next);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [nav, router]);

  const what = nav?.label ?? "dokumen";
  return (
    <div role="group" aria-label="Navigasi dokumen" className="flex items-center">
      <NavButton href={nav?.first ?? null} label={`${what} pertama`}>
        <IconFirst />
      </NavButton>
      <NavButton href={nav?.prev ?? null} label={`${what} sebelumnya ( [ )`}>
        <IconPrev />
      </NavButton>
      <span className="hidden min-w-[64px] px-1 text-center text-[12px] text-side-mute tabular-nums xl:inline" aria-live="polite">
        {nav ? (nav.index ? `${nav.index} / ${nav.total}` : `${nav.total} data`) : "—"}
      </span>
      <NavButton href={nav?.next ?? null} label={`${what} berikutnya ( ] )`}>
        <IconNext />
      </NavButton>
      <NavButton href={nav?.last ?? null} label={`${what} terakhir`}>
        <IconLast />
      </NavButton>
    </div>
  );
}

function HelpMenu() {
  const dd = useDropdown();
  const rows: [string, string][] = [
    ["/", "Cari customer, dokumen, produk"],
    ["[  ]", "Dokumen sebelumnya / berikutnya"],
    ["F", "Cari di daftar halaman ini"],
    ["Ctrl + P", "Cetak halaman"],
    ["Esc", "Tutup menu"],
  ];
  return (
    <div ref={dd.ref} className="relative">
      <button type="button" aria-expanded={dd.open} aria-haspopup="true" aria-label="Bantuan & pintasan" title="Bantuan & pintasan" onClick={dd.toggle} className={toolBtn}>
        <IconHelp />
      </button>
      {dd.open && (
        <div className="absolute top-full left-0 z-40 mt-2 w-[300px] rounded-lg border border-line bg-card p-3 text-ink shadow-[0_12px_32px_rgb(15_30_26/0.16)]">
          <div className="mb-2 text-[11px] font-semibold tracking-[0.08em] text-mute uppercase">Pintasan keyboard</div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[13px]">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt>
                  <kbd className="rounded border border-line bg-soft px-1.5 py-px font-mono text-[11.5px]">{k}</kbd>
                </dt>
                <dd className="text-mute">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 border-t border-line pt-2 text-[12px] text-mute">
            Toolbar mengikuti halaman yang dibuka. Tombol yang tidak berlaku di halaman ini tampil pudar.
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Toolbar aksi ala SAP B1, kontekstual per halaman: Refresh · ⏮ ◀ ▶ ⏭ · Cari di daftar · Cetak · Salin tautan · Bantuan.
 * Semua aksi hanya navigasi / tampilan; tidak ada yang mengubah data.
 */
export function ActionToolbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [copied, setCopied] = useState(false);
  const [hasListSearch, setHasListSearch] = useState(false);

  // Halaman daftar dengan kotak cari (?q=) mengaktifkan tombol "Cari di daftar".
  useEffect(() => {
    const t = setTimeout(() => setHasListSearch(!!document.querySelector('main input[name="q"]')), 50);
    return () => clearTimeout(t);
  }, [pathname]);

  const focusListSearch = () => {
    const el = document.querySelector<HTMLInputElement>('main input[name="q"]');
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.focus();
    el.select();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "f" || e.key === "F") {
        const el = document.querySelector<HTMLInputElement>('main input[name="q"]');
        if (el) {
          e.preventDefault();
          el.focus();
          el.select();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard diblokir browser; abaikan */
    }
  }

  return (
    <div role="toolbar" aria-label="Toolbar halaman" className="flex items-center">
      <button
        type="button"
        aria-label="Muat ulang data"
        title="Muat ulang data"
        onClick={() => startRefresh(() => router.refresh())}
        className={toolBtn}
      >
        <span className={refreshing ? "animate-spin" : ""}>
          <IconRefresh />
        </span>
      </button>
      <ToolSep />
      <RecordNavigator />
      <ToolSep />
      <button type="button" aria-label="Cari di daftar (F)" title="Cari di daftar (F)" disabled={!hasListSearch} onClick={focusListSearch} className={toolBtn}>
        <IconFilter />
      </button>
      <button type="button" aria-label="Cetak (Ctrl+P)" title="Cetak (Ctrl+P)" onClick={() => window.print()} className={toolBtn}>
        <IconPrint />
      </button>
      <button type="button" aria-label="Salin tautan halaman" title="Salin tautan halaman" onClick={copyLink} className={toolBtn}>
        <IconLink />
        {copied && (
          <span role="status" className="absolute top-full left-1/2 z-40 mt-2 -translate-x-1/2 rounded-md bg-ink px-2 py-1 text-[12px] whitespace-nowrap text-card shadow">
            Tautan disalin
          </span>
        )}
      </button>
      <ToolSep />
      <HelpMenu />
    </div>
  );
}
