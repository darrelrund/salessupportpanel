import type { OdooCustomer, OdooProduct, OdooSaleOrder } from "./types";

// Data contoh. Dipilih supaya aturan TOP bisa dites:
// - C001: customer baru (0 order)              → hanya CBD
// - C002: 2 order valid + 1 cancelled           → hanya CBD
// - C003: 3 order valid                         → TOP boleh
// - C004: 5 order valid (1 draft tidak dihitung) → TOP boleh

export const MOCK_CUSTOMERS: OdooCustomer[] = [
  { id: "C001", name: "PT Sinar Baru Kimia", address: "Jl. Industri Raya No. 12", city: "Bekasi" },
  { id: "C002", name: "CV Maju Bersama", address: "Jl. Gatot Subroto No. 45", city: "Bandung", npwp: "01.234.567.8-901.000" },
  { id: "C003", name: "PT Tirta Lestari", address: "Kawasan Industri MM2100 Blok B-3", city: "Cikarang", npwp: "02.345.678.9-012.000" },
  { id: "C004", name: "PT Agro Nusantara", address: "Jl. Rungkut Industri III No. 8", city: "Surabaya", npwp: "03.456.789.0-123.000" },
];

export const MOCK_PRODUCTS: OdooProduct[] = [
  { id: "P001", code: "GC-CAU-50", name: "Caustic Soda Flakes 98%", uom: "Sak 25 kg", listPrice: 285000 },
  { id: "P002", code: "GC-HCL-32", name: "Hydrochloric Acid 32%", uom: "Jerigen 30 kg", listPrice: 165000 },
  { id: "P003", code: "GC-PAC-30", name: "Poly Aluminium Chloride 30%", uom: "Sak 25 kg", listPrice: 410000 },
  { id: "P004", code: "GC-SOD-HC", name: "Sodium Hypochlorite 12%", uom: "Jerigen 25 kg", listPrice: 120000 },
  { id: "P005", code: "GC-CIT-AN", name: "Citric Acid Anhydrous", uom: "Sak 25 kg", listPrice: 520000 },
];

export const MOCK_ORDERS: OdooSaleOrder[] = [
  { id: "SO101", name: "SO/2026/0101", customerId: "C002", date: "2026-03-10", state: "done", amountTotal: 12500000 },
  { id: "SO102", name: "SO/2026/0102", customerId: "C002", date: "2026-06-02", state: "confirmed", amountTotal: 8300000 },
  { id: "SO103", name: "SO/2026/0103", customerId: "C002", date: "2026-07-15", state: "cancelled", amountTotal: 4000000 },
  { id: "SO201", name: "SO/2026/0201", customerId: "C003", date: "2026-01-20", state: "done", amountTotal: 21000000 },
  { id: "SO202", name: "SO/2026/0202", customerId: "C003", date: "2026-04-11", state: "done", amountTotal: 19500000 },
  { id: "SO203", name: "SO/2026/0203", customerId: "C003", date: "2026-09-05", state: "confirmed", amountTotal: 23750000 },
  { id: "SO301", name: "SO/2025/0301", customerId: "C004", date: "2025-08-01", state: "done", amountTotal: 30000000 },
  { id: "SO302", name: "SO/2025/0302", customerId: "C004", date: "2025-11-14", state: "done", amountTotal: 27000000 },
  { id: "SO303", name: "SO/2026/0303", customerId: "C004", date: "2026-02-03", state: "done", amountTotal: 31500000 },
  { id: "SO304", name: "SO/2026/0304", customerId: "C004", date: "2026-05-22", state: "done", amountTotal: 28800000 },
  { id: "SO305", name: "SO/2026/0305", customerId: "C004", date: "2026-10-09", state: "confirmed", amountTotal: 33000000 },
  { id: "SO306", name: "SO/2026/0306", customerId: "C004", date: "2026-11-25", state: "draft", amountTotal: 15000000 },
];
