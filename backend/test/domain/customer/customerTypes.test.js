import { describe, expect, it } from 'vitest';
import { CUSTOMER_TYPES, createCustomer } from '../../../src/domain/customer/customerTypes.js';
import { CompanyCustomer } from '../../../src/domain/customer/CompanyCustomer.js';
import { PrivateCustomer } from '../../../src/domain/customer/PrivateCustomer.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';
import { captureError } from '../../support/captureError.js';

const ADDRESS = Object.freeze({ street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz' });

describe('createCustomer', () => {
  it('US-05: erzeugt für "company" einen Firmenkunden', () => {
    const customer = createCustomer({ type: 'company', userId: 1, companyName: 'Muster AG', ...ADDRESS });

    expect(customer).toBeInstanceOf(CompanyCustomer);
    expect(customer.displayName()).toBe('Muster AG');
  });

  it('US-06: erzeugt für "private" einen Privatkunden', () => {
    const customer = createCustomer({ type: 'private', userId: 1, firstName: 'Hans', lastName: 'Meier', ...ADDRESS });

    expect(customer).toBeInstanceOf(PrivateCustomer);
    expect(customer.displayName()).toBe('Meier Hans');
  });

  it.each([undefined, '', 'COMPANY', 'firma', 'constructor'])('A-11: lehnt die Art "%s" beim Feld type ab, eine feste Auswahl muss genau stimmen', (type) => {
    const error = captureError(() => createCustomer({ type, userId: 1, companyName: 'Muster AG', ...ADDRESS }));

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe('type');
    expect(error.message).toBe('Bitte Firma oder Privatperson wählen.');
  });

  it('gibt die Prüfung der Felder an die Klasse weiter (AK-06.2)', () => {
    const error = captureError(() => createCustomer({ type: 'private', userId: 1, firstName: 'Hans', ...ADDRESS }));

    expect(error.field).toBe('lastName');
  });

  it('kennt genau die Arten "company" und "private"', () => {
    expect(CUSTOMER_TYPES).toEqual(['company', 'private']);
  });
});
