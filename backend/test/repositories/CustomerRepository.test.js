import { describe, expect, it } from 'vitest';
import { CustomerRepository } from '../../src/repositories/CustomerRepository.js';

// Unterklasse, die keine der abstrakten Methoden umsetzt.
class IncompleteCustomerRepository extends CustomerRepository {}

describe('CustomerRepository', () => {
  it('lässt sich nicht direkt erzeugen, weil es abstrakt ist', () => {
    expect(() => new CustomerRepository()).toThrow(TypeError);
  });

  it.each(['listByUser', 'findById', 'create', 'update', 'delete'])(
    'verlangt, dass eine Unterklasse %s() umsetzt',
    async (method) => {
      const repository = new IncompleteCustomerRepository();

      await expect(repository[method]()).rejects.toThrow(`IncompleteCustomerRepository muss ${method}() umsetzen.`);
    },
  );
});
