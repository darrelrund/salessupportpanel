import { MOCK_CUSTOMERS, MOCK_ORDERS, MOCK_PRODUCTS } from "./mock-data";
import type { OdooAdapter, OdooSaleOrder } from "./types";

export class MockOdooAdapter implements OdooAdapter {
  constructor(
    private readonly data = { customers: MOCK_CUSTOMERS, products: MOCK_PRODUCTS, orders: MOCK_ORDERS },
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
}
