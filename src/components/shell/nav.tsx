import type { Role } from "@prisma/client";
import { FORMS } from "@/modules/forms/definitions";
import {
  IconCard,
  IconCustomers,
  IconFolder,
  IconInbox,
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

/**
 * Struktur menu aplikasi (menu bar atas, breadcrumb + pindah section, menu HP).
 * Menu baru cukup ditambahkan di sini.
 */
export type NavItem = {
  href: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  /** Kata benda untuk breadcrumb halaman turunan, mis. "Detail Quotation". */
  noun?: string;
};
export type NavGroup = { key: string; label: string; items: NavItem[] };

export const NAV: NavGroup[] = [
  {
    key: "sales",
    label: "Sales",
    items: [
      { href: "/overview", label: "Overview", description: "Ringkasan pipeline & KPI", icon: <IconOverview /> },
      { href: "/tasks", label: "Antrean tugas", description: "Approval, draf, dan tindak lanjut Anda", icon: <IconQueue /> },
      { href: "/rfq", label: "Permintaan (RFQ)", description: "Permintaan Quotation dari Sales", icon: <IconInbox />, noun: "RFQ" },
      { href: "/quotations", label: "Quotation", description: "Penawaran harga & approval", icon: <IconQuotation />, noun: "Quotation" },
      { href: "/purchase-orders", label: "Penerimaan PO", description: "PO customer vs Quotation & credit limit", icon: <IconReceipt />, noun: "PO" },
      { href: "/performance", label: "Performance", description: "Kinerja Quotation per periode", icon: <IconPerformance /> },
      { href: "/shipping-costs", label: "Biaya Pengiriman", description: "Tarif acuan ongkir per rute", icon: <IconTruck />, noun: "tarif" },
    ],
  },
  {
    key: "customer",
    label: "Customer",
    items: [
      { href: "/customers", label: "Customer Database", description: "Data master customer dari Odoo", icon: <IconCustomers />, noun: "customer" },
      { href: "/customer-registrations", label: "Pendaftaran Customer", description: "Customer baru + dokumen legal (OCR)", icon: <IconUserPlus />, noun: "pendaftaran" },
      { href: "/credit-limits", label: "Credit Limit", description: "Pengajuan batas kredit customer", icon: <IconCard />, noun: "pengajuan" },
    ],
  },
  {
    key: "product",
    label: "Product",
    items: [
      { href: "/products", label: "Daftar Produk", description: "Family, variant & harga PL per liter", icon: <IconProduct /> },
      { href: "/pricelist", label: "Pricelist", description: "Harga per pricelist customer", icon: <IconTag /> },
    ],
  },
  {
    key: "forms",
    label: "Formulir",
    // Item per formulir lebih dulu: findSection memakai kecocokan pertama, "/forms" menangkap sisanya.
    items: [
      ...FORMS.map((f) => ({ href: `/forms/${f.code}`, label: f.title, description: f.formNumber, icon: <IconFolder />, noun: "formulir" })),
      { href: "/forms", label: "Semua formulir", description: "Formulir online SOP Bisnis", icon: <IconFolder /> },
    ],
  },
];

export const isActiveHref = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + "/");

export function findSection(pathname: string): { group: NavGroup; item: NavItem } | null {
  for (const group of NAV) {
    const item = group.items.find((i) => isActiveHref(pathname, i.href));
    if (item) return { group, item };
  }
  return null;
}

/** Halaman di bawah section (detail / buat / ubah), untuk ujung breadcrumb. Null = halaman daftar. */
export function subPageLabel(pathname: string, item: NavItem): string | null {
  if (pathname === item.href) return null;
  const rest = pathname.slice(item.href.length);
  const noun = item.noun ?? "";
  if (rest === "/new") return `${item.href === "/rfq" ? "Kirim" : "Buat"} ${noun}`.trim();
  if (rest.endsWith("/edit")) return `Ubah ${noun}`.trim();
  return `Detail ${noun}`.trim();
}

function formShortcuts(role: Role) {
  return FORMS.filter((f) => f.creatorRoles.includes(role)).map((f) => ({ href: `/forms/${f.code}/new`, label: f.title, description: f.formNumber }));
}

/** Pintasan "+ Buat" per peran. Hak akses tetap dicek di server pada halaman tujuannya. */
export const QUICK_CREATE: Partial<Record<Role, { href: string; label: string; description: string }[]>> = {
  SSS: [
    { href: "/quotations/new", label: "Quotation", description: "Penawaran harga baru" },
    { href: "/purchase-orders/new", label: "Catat PO customer", description: "Dari Quotation yang disetujui" },
    { href: "/customer-registrations/new", label: "Pendaftaran customer", description: "Customer baru + NIB / NPWP" },
  ],
  SALES: [
    { href: "/rfq/new", label: "RFQ", description: "Minta Quotation ke Sales Support" },
    { href: "/credit-limits/new", label: "Pengajuan credit limit", description: "Batas kredit untuk customer" },
    ...formShortcuts("SALES"),
  ],
  LEADER_SS: formShortcuts("LEADER_SS"),
  FTE: formShortcuts("FTE"),
};
