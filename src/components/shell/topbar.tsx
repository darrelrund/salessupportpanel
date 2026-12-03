"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Crumb = { label: string; href?: string };

const SECTIONS: { prefix: string; group: string; label: string }[] = [
  { prefix: "/overview", group: "Sales", label: "Overview" },
  { prefix: "/tasks", group: "Sales", label: "Antrean tugas" },
  { prefix: "/rfq", group: "Sales", label: "Permintaan (RFQ)" },
  { prefix: "/quotations", group: "Sales", label: "Quotation" },
  { prefix: "/purchase-orders", group: "Sales", label: "Penerimaan PO" },
  { prefix: "/performance", group: "Sales", label: "Performance" },
  { prefix: "/shipping-costs", group: "Sales", label: "Biaya Pengiriman" },
  { prefix: "/customers", group: "Customer", label: "Customer Database" },
  { prefix: "/customer-registrations", group: "Customer", label: "Pendaftaran Customer" },
  { prefix: "/credit-limits", group: "Customer", label: "Credit Limit" },
  { prefix: "/products", group: "Product", label: "Daftar Produk" },
  { prefix: "/pricelist", group: "Product", label: "Pricelist" },
];

function crumbs(pathname: string): Crumb[] {
  const section = SECTIONS.find((s) => pathname === s.prefix || pathname.startsWith(s.prefix + "/"));
  if (!section) return [];
  const out: Crumb[] = [{ label: section.group }];
  if (pathname === section.prefix) return [...out, { label: section.label }];
  out.push({ label: section.label, href: section.prefix });
  const rest = pathname.slice(section.prefix.length);
  const noun = SUB_NOUN[section.prefix] ?? "";
  if (rest === "/new") out.push({ label: `${section.prefix === "/rfq" ? "Kirim" : "Buat"} ${noun}`.trim() });
  else if (rest.endsWith("/edit")) out.push({ label: `Ubah ${noun}`.trim() });
  else out.push({ label: `Detail ${noun}`.trim() });
  return out;
}

const SUB_NOUN: Record<string, string> = {
  "/quotations": "Quotation",
  "/rfq": "RFQ",
  "/purchase-orders": "PO",
  "/customers": "customer",
  "/customer-registrations": "pendaftaran",
  "/credit-limits": "pengajuan",
  "/shipping-costs": "tarif",
};

export function Topbar() {
  const pathname = usePathname();
  const items = crumbs(pathname);
  const today = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  return (
    <header className="sticky top-0 z-10 flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line bg-card/90 px-4 py-2 backdrop-blur sm:px-8">
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[13.5px] whitespace-nowrap">
        {items.map((c, i) => (
          <span key={i} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden="true" className="text-line">/</span>}
            {c.href ? (
              <Link href={c.href} className="text-mute hover:text-ink hover:underline">{c.label}</Link>
            ) : (
              <span className={i === items.length - 1 ? "font-semibold" : "text-mute"}>{c.label}</span>
            )}
          </span>
        ))}
      </nav>
      <div className="flex items-center gap-3 text-[12.5px] text-mute">
        <span className="rounded-full bg-warn-soft px-2.5 py-0.5 font-medium whitespace-nowrap text-warn">
          Data contoh · Odoo belum terhubung
        </span>
        <span className="hidden md:inline" suppressHydrationWarning>{today}</span>
      </div>
    </header>
  );
}
