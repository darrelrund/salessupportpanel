export type OdooCustomer = {
  id: string;
  name: string;
  address: string;
  city: string;
  npwp?: string;
  /** Credit limit di Odoo (Rupiah). 0 = belum punya limit (CBD). */
  creditLimit: number;
  /** Piutang berjalan (AR) yang belum dibayar, Rupiah. */
  outstanding: number;
};

/** Kemasan jual produk cair (isi liter di `PACKAGING_LITERS`, src/modules/quotation/pricing.ts). */
export type PackagingCode = "PAIL" | "DRUM" | "IBC";

/** Produk = satu variant dalam product family. Harga list (PL) per liter. */
export type OdooProduct = {
  id: string;
  code: string;
  /** Nama tampilan: family + variant. */
  name: string;
  family: string;
  variant: string;
  /** Harga PL per liter (Rupiah). */
  pricePerLiter: number;
  /** Kemasan yang tersedia untuk produk ini. */
  packagings: PackagingCode[];
  /** Berat jenis (kg/L), untuk estimasi ongkir. */
  densityKgPerL: number;
};

/** Pricelist Odoo (product.pricelist), disederhanakan: harga tetap per liter per produk. */
export type OdooPricelist = {
  id: string;
  name: string;
  description: string;
};

export type OdooPricelistItem = {
  pricelistId: string;
  productId: string;
  /** Harga per liter. */
  price: number;
  /** Minimal qty (jumlah kemasan). */
  minQty: number;
};

/** Tarif pengiriman per tujuan dan armada (delivery.carrier), disederhanakan. */
export type OdooShippingRate = {
  id: string;
  origin: string;
  destinationCity: string;
  province: string;
  vehicle: string;
  capacityKg: number;
  cost: number;
  leadTimeDays: number;
  carrier: string;
};

/** Mengikuti state sales order Odoo (disederhanakan). */
export type OdooOrderState = "draft" | "confirmed" | "done" | "cancelled";

export type OdooSaleOrder = {
  id: string;
  name: string;
  customerId: string;
  date: string; // ISO date
  state: OdooOrderState;
  amountTotal: number;
};

/**
 * Satu-satunya pintu akses data Odoo. Kode bisnis hanya bergantung pada interface ini,
 * sehingga MockOdooAdapter bisa diganti adapter Odoo asli (Fase 3) tanpa mengubah logika bisnis.
 */
export interface OdooAdapter {
  getCustomers(): Promise<OdooCustomer[]>;
  getCustomer(id: string): Promise<OdooCustomer | null>;
  getProducts(): Promise<OdooProduct[]>;
  getProduct(id: string): Promise<OdooProduct | null>;
  getOrderHistory(customerId: string): Promise<OdooSaleOrder[]>;
  getAllOrders(): Promise<OdooSaleOrder[]>;
  getPricelists(): Promise<OdooPricelist[]>;
  getPricelistItems(): Promise<OdooPricelistItem[]>;
  getShippingRates(): Promise<OdooShippingRate[]>;
  getShippingRate(id: string): Promise<OdooShippingRate | null>;
}
