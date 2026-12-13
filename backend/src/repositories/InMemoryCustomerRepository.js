import { CustomerRepository } from './CustomerRepository.js';
import { createCustomer } from '../domain/customer/customerTypes.js';

/**
 * Hält Kunden im Speicher. Für Tests ohne Datenbank (NFR-11).
 *
 * Gespeichert werden nur die flachen Werte. Jede Abfrage erzeugt daraus einen neuen Kunden.
 * So gibt das Repository nie dasselbe Objekt heraus, das es speichert (siehe README.md).
 */
export class InMemoryCustomerRepository extends CustomerRepository {
  #valuesById = new Map();
  #nextId = 1;

  async listByUser(userId) {
    const customers = [];
    for (const values of this.#valuesById.values()) {
      if (values.userId === userId) {
        customers.push(createCustomer(values));
      }
    }
    return customers;
  }

  async findById(userId, customerId) {
    const values = this.#valuesById.get(customerId);
    if (values === undefined || values.userId !== userId) {
      return null;
    }
    return createCustomer(values);
  }

  async create(customer) {
    const saved = customer.withId(this.#nextId);
    this.#nextId += 1;
    this.#valuesById.set(saved.id, saved.toValues());
    return createCustomer(saved.toValues());
  }

  async update(customer) {
    const existing = this.#valuesById.get(customer.id);
    if (existing === undefined || existing.userId !== customer.userId) {
      return null;
    }
    this.#valuesById.set(customer.id, customer.toValues());
    return createCustomer(customer.toValues());
  }

  async delete(userId, customerId) {
    const existing = this.#valuesById.get(customerId);
    if (existing === undefined || existing.userId !== userId) {
      return false;
    }
    return this.#valuesById.delete(customerId);
  }
}
