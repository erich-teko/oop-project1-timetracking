import { describe, expect, it } from 'vitest';
import { PrivateCustomer } from '../../../src/domain/customer/PrivateCustomer.js';
import { Customer } from '../../../src/domain/customer/Customer.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';
import { captureError } from '../../support/captureError.js';

/** Privatkunde aus AK-06.1 mit einer gültigen Adresse. */
const HANS_MEIER = Object.freeze({
  userId: 1,
  firstName: 'Hans',
  lastName: 'Meier',
  street: 'Seestrasse 5',
  zip: '6300',
  city: 'Zug',
  country: 'Schweiz',
});

describe('PrivateCustomer', () => {
  it('AK-06.1: erscheint in der Kundenliste als "Meier Hans"', () => {
    const customer = new PrivateCustomer(HANS_MEIER);

    expect(customer).toBeInstanceOf(Customer);
    expect(customer.displayName()).toBe('Meier Hans');
  });

  it('AK-06.2: lehnt einen leeren Nachnamen ab und markiert das Feld', () => {
    const error = captureError(() => new PrivateCustomer({ ...HANS_MEIER, lastName: '' }));

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe('lastName');
    expect(error.message).toBe('Bitte einen Nachnamen eingeben.');
  });

  it('FR-08: lehnt einen leeren Vornamen ab', () => {
    const error = captureError(() => new PrivateCustomer({ ...HANS_MEIER, firstName: '  ' }));

    expect(error.field).toBe('firstName');
    expect(error.message).toBe('Bitte einen Vornamen eingeben.');
  });

  it.each(['firstName', 'lastName'])('A-15: lehnt im Feld %s mehr als 100 Zeichen ab', (field) => {
    const error = captureError(() => new PrivateCustomer({ ...HANS_MEIER, [field]: 'A'.repeat(101) }));

    expect(error.field).toBe(field);
    expect(error.message).toBe('Bitte höchstens 100 Zeichen eingeben.');
  });

  it('FR-08: lehnt eine Adresse ohne Strasse ab', () => {
    const error = captureError(() => new PrivateCustomer({ ...HANS_MEIER, street: '' }));

    expect(error.field).toBe('street');
  });

  it('FR-09: prüft auch beim Privatkunden die Schweizer PLZ', () => {
    const error = captureError(() => new PrivateCustomer({ ...HANS_MEIER, zip: '630' }));

    expect(error.message).toBe('PLZ muss 4 Ziffern haben');
  });

  it('entfernt Leerzeichen am Rand der Namen', () => {
    const customer = new PrivateCustomer({ ...HANS_MEIER, firstName: ' Hans ', lastName: ' Meier ' });

    expect(customer.firstName).toBe('Hans');
    expect(customer.lastName).toBe('Meier');
  });

  it('hat die Art "private"', () => {
    expect(new PrivateCustomer(HANS_MEIER).type).toBe('private');
    expect(PrivateCustomer.TYPE).toBe('private');
  });

  it('liefert alle Werte flach für Repository und API', () => {
    expect(new PrivateCustomer(HANS_MEIER).toValues()).toEqual({
      id: null,
      userId: 1,
      type: 'private',
      firstName: 'Hans',
      lastName: 'Meier',
      street: 'Seestrasse 5',
      zip: '6300',
      city: 'Zug',
      country: 'Schweiz',
    });
  });
});
