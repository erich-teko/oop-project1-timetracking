import { describe, expect, it } from 'vitest';
import { Customer } from '../../../src/domain/customer/Customer.js';
import { CompanyCustomer } from '../../../src/domain/customer/CompanyCustomer.js';
import { PrivateCustomer } from '../../../src/domain/customer/PrivateCustomer.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';
import { captureError } from '../../support/captureError.js';

/** Kunde "Muster AG" in Luzern aus AK-07.1. */
const MUSTER_AG = Object.freeze({
  id: 5,
  userId: 1,
  companyName: 'Muster AG',
  street: 'Bahnhofstrasse 1',
  zip: '6003',
  city: 'Luzern',
  country: 'Schweiz',
});

const ADDRESS = Object.freeze({ street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz' });

// Unterklasse, die keine der abstrakten Methoden umsetzt.
class IncompleteCustomer extends Customer {}

describe('Customer', () => {
  it('lässt sich nicht direkt erzeugen, weil es abstrakt ist', () => {
    expect(() => new Customer({ userId: 1, ...ADDRESS })).toThrow(TypeError);
  });

  it.each([
    ['type', (customer) => customer.type],
    ['displayName()', (customer) => customer.displayName()],
    ['details()', (customer) => customer.details()],
  ])('verlangt, dass eine Unterklasse %s umsetzt', (name, call) => {
    const customer = new IncompleteCustomer({ userId: 1, ...ADDRESS });

    expect(() => call(customer)).toThrow(`IncompleteCustomer muss ${name} umsetzen.`);
  });

  it('hat ohne ID den Wert null, solange er nicht gespeichert ist', () => {
    expect(new CompanyCustomer({ ...MUSTER_AG, id: undefined }).id).toBeNull();
  });

  it.each([0, -1, 1.5, '5'])('lehnt die ID %s ab', (id) => {
    expect(() => new CompanyCustomer({ ...MUSTER_AG, id })).toThrow(TypeError);
  });

  it.each([undefined, 0, '1'])('FR-01: verlangt die ID des Benutzers, nicht %s', (userId) => {
    expect(() => new CompanyCustomer({ ...MUSTER_AG, userId })).toThrow(TypeError);
  });

  it('ist unveränderlich', () => {
    const customer = new CompanyCustomer(MUSTER_AG);

    expect(() => {
      customer.companyName = 'Andere AG';
    }).toThrow(TypeError);
    expect(customer.companyName).toBe('Muster AG');
  });

  describe('withDetails (US-07)', () => {
    it('AK-07.1: übernimmt Ort "Zug" und PLZ "6300" und behält ID und Benutzer', () => {
      const customer = new CompanyCustomer(MUSTER_AG);

      const changed = customer.withDetails({ ...MUSTER_AG, zip: '6300', city: 'Zug' });

      expect(changed.address.city).toBe('Zug');
      expect(changed.address.zip).toBe('6300');
      expect(changed.id).toBe(5);
      expect(changed.userId).toBe(1);
    });

    it('AK-07.1: verändert den bisherigen Kunden nicht', () => {
      const customer = new CompanyCustomer(MUSTER_AG);

      customer.withDetails({ ...MUSTER_AG, zip: '6300', city: 'Zug' });

      expect(customer.address.city).toBe('Luzern');
    });

    it('AK-07.2: lehnt ein geleertes Pflichtfeld ab, die bisherigen Daten bleiben', () => {
      const customer = new CompanyCustomer(MUSTER_AG);

      const error = captureError(() => customer.withDetails({ ...MUSTER_AG, city: '' }));

      expect(error).toBeInstanceOf(ValidationError);
      expect(error.field).toBe('city');
      expect(customer.address.city).toBe('Luzern');
    });

    it('A-10: verlangt beim Ändern das Land und setzt nicht "Schweiz"', () => {
      const wien = new CompanyCustomer({ ...MUSTER_AG, zip: '1010', city: 'Wien', country: 'Österreich' });
      const withoutCountry = { ...MUSTER_AG, zip: '1010', city: 'Wien' };
      delete withoutCountry.country;

      const error = captureError(() => wien.withDetails(withoutCountry));

      expect(error).toBeInstanceOf(ValidationError);
      expect(error.field).toBe('country');
      expect(wien.address.country).toBe('Österreich');
    });

    it('AK-07.3: bleibt ein Firmenkunde, auch wenn die Werte eine andere Art nennen', () => {
      const customer = new CompanyCustomer(MUSTER_AG);

      const changed = customer.withDetails({ ...MUSTER_AG, type: 'private', firstName: 'Hans', lastName: 'Meier' });

      expect(changed).toBeInstanceOf(CompanyCustomer);
      expect(changed.type).toBe('company');
      expect(changed.displayName()).toBe('Muster AG');
    });

    it('AK-07.3: bleibt ein Privatkunde', () => {
      const customer = new PrivateCustomer({ ...ADDRESS, userId: 1, firstName: 'Hans', lastName: 'Meier' });

      const changed = customer.withDetails({ ...ADDRESS, firstName: 'Hans', lastName: 'Muster' });

      expect(changed).toBeInstanceOf(PrivateCustomer);
      expect(changed.displayName()).toBe('Muster Hans');
    });

    it('FR-01: übernimmt keine fremde ID oder fremden Benutzer aus den Werten', () => {
      const customer = new CompanyCustomer(MUSTER_AG);

      const changed = customer.withDetails({ ...MUSTER_AG, id: 99, userId: 2 });

      expect(changed.id).toBe(5);
      expect(changed.userId).toBe(1);
    });
  });

  describe('withId', () => {
    it('liefert denselben Kunden mit der neuen ID', () => {
      const customer = new CompanyCustomer({ ...MUSTER_AG, id: undefined, contactPerson: 'Anna Muster' });

      const saved = customer.withId(7);

      expect(saved).toBeInstanceOf(CompanyCustomer);
      expect(saved.toValues()).toEqual({ ...customer.toValues(), id: 7 });
      expect(customer.id).toBeNull();
    });
  });
});
