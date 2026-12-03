"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconCard,
  IconCustomers,
  IconInbox,
  IconLogout,
  IconOverview,
  IconPerformance,
  IconProduct,
  IconQueue,
  IconQuotation,
  IconReceipt,
  IconTag,
  IconTruck,
  IconUserPlus,
} from "./icons";

type NavItem = { href: string; label: string; icon: React.ReactNode; badge?: number; alert?: boolean };

type Props = {
  userName: string;
  roleLabel: string;
  taskCount: number;
  /** Jumlah tugas yang lewat SLA (badge merah). */
  lateCount: number;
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

export function Sidebar({ userName, roleLabel, taskCount, lateCount, logoutAction }: Props) {
  const pathname = usePathname();
  const groups: { title: string; items: NavItem[] }[] = [
    {
      title: "Sales",
      items: [
        { href: "/overview", label: "Overview", icon: <IconOverview /> },
        { href: "/tasks", label: "Antrean tugas", icon: <IconQueue />, badge: taskCount, alert: lateCount > 0 },
        { href: "/rfq", label: "Permintaan (RFQ)", icon: <IconInbox /> },
        { href: "/quotations", label: "Quotation", icon: <IconQuotation /> },
        { href: "/purchase-orders", label: "Penerimaan PO", icon: <IconReceipt /> },
        { href: "/performance", label: "Performance", icon: <IconPerformance /> },
        { href: "/shipping-costs", label: "Biaya Pengiriman", icon: <IconTruck /> },
      ],
    },
    {
      title: "Customer",
      items: [
        { href: "/customers", label: "Customer Database", icon: <IconCustomers /> },
        { href: "/customer-registrations", label: "Pendaftaran Customer", icon: <IconUserPlus /> },
        { href: "/credit-limits", label: "Credit Limit", icon: <IconCard /> },
      ],
    },
    {
      title: "Product",
      items: [
        { href: "/products", label: "Daftar Produk", icon: <IconProduct /> },
        { href: "/pricelist", label: "Pricelist", icon: <IconTag /> },
      ],
    },
  ];

  const isActive = (item: NavItem) => pathname === item.href || pathname.startsWith(item.href + "/");

  return (
    <nav
      aria-label="Menu utama"
      className="flex flex-col bg-side text-side-ink lg:sticky lg:top-0 lg:h-screen lg:w-[248px] lg:flex-none lg:overflow-y-auto"
    >
      <div className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-3.5 lg:px-[18px] lg:py-5">
        <div
          aria-hidden="true"
          className="grid h-9 w-9 flex-none place-items-center rounded-[9px] bg-gradient-to-br from-[#2fa889] to-[#0e6b5a] text-xs font-bold tracking-wide text-white"
        >
          GCI
        </div>
        <div className="min-w-0">
          <div className="text-[15px] leading-tight font-bold text-white">Sales Support Hub</div>
          <div className="mt-0.5 truncate text-[11.5px] text-side-mute">PT Green Chemicals Indonesia</div>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto px-2.5 py-2 [scrollbar-width:none] lg:flex-col lg:gap-0.5 lg:py-2.5">
        {groups.map((g) => (
          <div key={g.title} className="contents lg:block">
            <div className="hidden px-2.5 pt-4 pb-1.5 text-[11px] font-semibold tracking-[0.08em] text-side-mute uppercase lg:block">
              {g.title}
            </div>
            {g.items.map((item) => {
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-[11px] rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors lg:px-2.5 lg:py-[9px] ${
                    active
                      ? "bg-side-2 text-white shadow-[inset_0_-2px_0_#3db89d] lg:shadow-[inset_3px_0_0_#3db89d]"
                      : "hover:bg-white/[0.06]"
                  } focus-visible:outline-[#3db89d]`}
                >
                  <span className="opacity-85">{item.icon}</span>
                  <span className="flex-1">{item.label}</span>
                  {!!item.badge && (
                    <span
                      title={item.alert ? `${lateCount} lewat SLA` : undefined}
                      className={`rounded-full px-2 text-[11.5px] leading-[18px] font-semibold ${
                        item.alert ? "bg-[#f4a39b] text-[#3b1613]" : "bg-[#3db89d] text-[#06201a]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2.5 border-t border-white/[0.07] px-4 py-2.5 lg:mt-auto lg:py-3.5">
        <div
          aria-hidden="true"
          className="grid h-[34px] w-[34px] flex-none place-items-center rounded-full bg-[#1c5447] text-xs font-semibold text-white"
        >
          {initials(userName)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold text-white">{userName}</div>
          <div className="truncate text-[11.5px] text-side-mute">{roleLabel}</div>
        </div>
        <form action={logoutAction}>
          <button
            type="submit"
            title="Keluar"
            aria-label="Keluar"
            className="grid h-8 w-8 place-items-center rounded-md text-side-mute transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-[#3db89d]"
          >
            <IconLogout />
          </button>
        </form>
      </div>
    </nav>
  );
}
