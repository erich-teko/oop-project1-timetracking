export const DEMO_CUSTOMER_ID = 1;

/** Übergang für #60: #59 ersetzt diesen Lesekatalog durch das echte Kunden-Repository. */
export class DemoProjectCustomers {
  async list() {
    return [{ id: DEMO_CUSTOMER_ID, name: 'Muster AG' }];
  }
}
