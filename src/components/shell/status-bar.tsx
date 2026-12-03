"use client";

import { useEffect, useState } from "react";

const fmt = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  return <span suppressHydrationWarning>{fmt.format(now)} WIB</span>;
}

const Sep = () => <span aria-hidden="true" className="h-3 w-px bg-line" />;

/** Status bar tipis di bawah layar (gaya ERP): pengguna, sumber data, waktu WIB. */
export function StatusBar({ userName, roleLabel }: { userName: string; roleLabel: string }) {
  return (
    <footer className="sticky bottom-0 z-20 hidden print:hidden border-t border-line bg-head/95 backdrop-blur md:block">
      <div className="flex h-7 items-center gap-3 px-5 text-[11.5px] text-mute">
        <span>
          <span className="font-semibold text-ink">{userName}</span> · {roleLabel}
        </span>
        <Sep />
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-warn" />
          Odoo: data contoh (mock)
        </span>
        <Sep />
        <span>
          Tekan <kbd className="rounded border border-line bg-card px-1 font-sans">/</kbd> untuk mencari
        </span>
        <span className="ml-auto tabular-nums">
          <Clock />
        </span>
        <Sep />
        <span>Sales Support Hub · Fase 1</span>
      </div>
    </footer>
  );
}
