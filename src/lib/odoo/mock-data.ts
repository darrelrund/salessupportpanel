import type { OdooCustomer, OdooPricelist, OdooPricelistItem, OdooProduct, OdooSaleOrder, OdooShippingRate } from "./types";

// Data contoh. Dipilih supaya aturan TOP bisa dites:
// - C001: customer baru (0 order)              → hanya CBD
// - C002: 2 order valid + 1 cancelled           → hanya CBD
// - C003: 3 order valid                         → TOP boleh
// - C004: 5 order valid (1 draft tidak dihitung) → TOP boleh
// Credit limit & piutang: C004 tinggal ±38 jt dari limit, supaya cek "lewat credit limit" di PO bisa dites.

export const MOCK_CUSTOMERS: OdooCustomer[] = [
  { id: "C001", name: "PT Sinar Baru Kimia", address: "Jl. Industri Raya No. 12", city: "Bekasi", creditLimit: 0, outstanding: 0 },
  { id: "C002", name: "CV Maju Bersama", address: "Jl. Gatot Subroto No. 45", city: "Bandung", npwp: "01.234.567.8-901.000", creditLimit: 25000000, outstanding: 8300000 },
  { id: "C003", name: "PT Tirta Lestari", address: "Kawasan Industri MM2100 Blok B-3", city: "Cikarang", npwp: "02.345.678.9-012.000", creditLimit: 75000000, outstanding: 23750000 },
  { id: "C004", name: "PT Agro Nusantara", address: "Jl. Rungkut Industri III No. 8", city: "Surabaya", npwp: "03.456.789.0-123.000", creditLimit: 100000000, outstanding: 61800000 },
];

// Produk cair per family → variant, harga PL per liter. Kemasan: Pail 25 L, Drum 200 L, IBC 1.000 L.
const product = (id: string, code: string, family: string, variant: string, pricePerLiter: number, packagings: OdooProduct["packagings"], densityKgPerL: number): OdooProduct =>
  ({ id, code, name: `${family} ${variant}`, family, variant, pricePerLiter, packagings, densityKgPerL });

export const MOCK_PRODUCTS: OdooProduct[] = [
  product("P001", "GC-EPX-100", "Epoxy Coating", "Primer EP-100", 95000, ["PAIL", "DRUM"], 1.4),
  product("P002", "GC-EPX-200", "Epoxy Coating", "Topcoat EP-200", 120000, ["PAIL", "DRUM"], 1.35),
  product("P003", "GC-THN-20", "Thinner", "T-20 Epoxy", 38000, ["PAIL", "DRUM"], 0.87),
  product("P004", "GC-DGR-50", "Degreaser", "Alkaline DG-50", 42000, ["PAIL", "DRUM", "IBC"], 1.1),
  product("P005", "GC-DGR-55", "Degreaser", "Solvent DG-55", 51000, ["PAIL", "DRUM"], 0.9),
  product("P006", "GC-CIN-300", "Corrosion Inhibitor", "CI-300", 68000, ["DRUM", "IBC"], 1.05),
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

export const MOCK_PRICELISTS: OdooPricelist[] = [
  { id: "PL-PUB", name: "Public", description: "Harga list standar" },
  { id: "PL-DIST", name: "Distributor", description: "Distributor resmi, min. order 10 kemasan" },
  { id: "PL-MINE", name: "Kontrak Mining 2026", description: "Harga kontrak tahunan sektor tambang" },
];

const round100 = (n: number) => Math.round(n / 100) * 100;

export const MOCK_PRICELIST_ITEMS: OdooPricelistItem[] = MOCK_PRODUCTS.flatMap((p) => [
  { pricelistId: "PL-PUB", productId: p.id, price: p.pricePerLiter, minQty: 1 },
  { pricelistId: "PL-DIST", productId: p.id, price: round100(p.pricePerLiter * 0.9), minQty: 10 },
  ...(p.family === "Degreaser" || p.family === "Corrosion Inhibitor"
    ? [{ pricelistId: "PL-MINE", productId: p.id, price: round100(p.pricePerLiter * 0.85), minQty: 20 }]
    : []),
]);

export const MOCK_SHIPPING_RATES: OdooShippingRate[] = [
  { id: "SR01", origin: "WH Jakarta", destinationCity: "Bekasi", province: "Jawa Barat", vehicle: "CDE", capacityKg: 2000, cost: 850000, leadTimeDays: 1, carrier: "Armada GCI" },
  { id: "SR02", origin: "WH Jakarta", destinationCity: "Cikarang", province: "Jawa Barat", vehicle: "CDD", capacityKg: 4000, cost: 1250000, leadTimeDays: 1, carrier: "Armada GCI" },
  { id: "SR03", origin: "WH Jakarta", destinationCity: "Bandung", province: "Jawa Barat", vehicle: "CDD", capacityKg: 4000, cost: 2400000, leadTimeDays: 1, carrier: "PT Lintas Kargo" },
  { id: "SR04", origin: "WH Jakarta", destinationCity: "Semarang", province: "Jawa Tengah", vehicle: "Fuso", capacityKg: 8000, cost: 5800000, leadTimeDays: 2, carrier: "PT Lintas Kargo" },
  { id: "SR05", origin: "WH Jakarta", destinationCity: "Surabaya", province: "Jawa Timur", vehicle: "Fuso", capacityKg: 8000, cost: 8500000, leadTimeDays: 3, carrier: "PT Lintas Kargo" },
  { id: "SR06", origin: "WH Jakarta", destinationCity: "Surabaya", province: "Jawa Timur", vehicle: "Wingbox", capacityKg: 15000, cost: 12900000, leadTimeDays: 3, carrier: "PT Samudra Logistik" },
  { id: "SR07", origin: "WH Jakarta", destinationCity: "Balikpapan", province: "Kalimantan Timur", vehicle: "Kontainer 20ft", capacityKg: 20000, cost: 24500000, leadTimeDays: 9, carrier: "PT Samudra Logistik" },
  { id: "SR08", origin: "WH Jakarta", destinationCity: "Sangatta", province: "Kalimantan Timur", vehicle: "Kontainer 20ft", capacityKg: 20000, cost: 31000000, leadTimeDays: 12, carrier: "PT Samudra Logistik" },
  { id: "SR09", origin: "WH Jakarta", destinationCity: "Batam", province: "Kepulauan Riau", vehicle: "Kontainer 20ft", capacityKg: 20000, cost: 18750000, leadTimeDays: 6, carrier: "PT Samudra Logistik" },
  { id: "SR10", origin: "WH Surabaya", destinationCity: "Surabaya", province: "Jawa Timur", vehicle: "CDE", capacityKg: 2000, cost: 750000, leadTimeDays: 1, carrier: "Armada GCI" },
];
