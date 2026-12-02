export type OdooCustomer = {
  id: string;
  name: string;
  address: string;
  city: string;
  npwp?: string;
};

export type OdooProduct = {
  id: string;
  code: string;
  name: string;
  uom: string;
  listPrice: number;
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
}
