import { MOCK_CUSTOMERS, MOCK_ORDERS, MOCK_PRICELIST_ITEMS, MOCK_PRICELISTS, MOCK_PRODUCTS, MOCK_SHIPPING_RATES } from "./mock-data";
import type { OdooAdapter, OdooSaleOrder } from "./types";

export class MockOdooAdapter implements OdooAdapter {
  constructor(
    private readonly data = {
      customers: MOCK_CUSTOMERS,
      products: MOCK_PRODUCTS,
      orders: MOCK_ORDERS,
      pricelists: MOCK_PRICELISTS,
      pricelistItems: MOCK_PRICELIST_ITEMS,
      shippingRates: MOCK_SHIPPING_RATES,
    },
  ) {}

  async getCustomers() {
    return [...this.data.customers];
  }
  async getCustomer(id: string) {
    return this.data.customers.find((c) => c.id === id) ?? null;
  }
  async getProducts() {
    return [...this.data.products];
  }
  async getProduct(id: string) {
    return this.data.products.find((p) => p.id === id) ?? null;
  }
  async getOrderHistory(customerId: string): Promise<OdooSaleOrder[]> {
    return this.data.orders
      .filter((o) => o.customerId === customerId)
      .sort((a, b) => b.date.localeCompare(a.date));
  }
  async getAllOrders(): Promise<OdooSaleOrder[]> {
    return [...this.data.orders];
  }
  async getPricelists() {
    return [...this.data.pricelists];
  }
  async getPricelistItems() {
    return [...this.data.pricelistItems];
  }
  async getShippingRates() {
    return [...this.data.shippingRates];
  }
  async getShippingRate(id: string) {
    return this.data.shippingRates.find((r) => r.id === id) ?? null;
  }
}
