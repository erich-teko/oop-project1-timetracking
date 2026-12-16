import { describe, expect, it } from 'vitest';
import { CompanyCustomer } from '../../../src/domain/customer/CompanyCustomer.js';
import { Customer } from '../../../src/domain/customer/Customer.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';
import { captureError } from '../../support/captureError.js';

/** Firmenkunde aus AK-05.1. */
const MUSTER_AG = Object.freeze({
  userId: 1,
  companyName: 'Muster AG',
  street: 'Bahnhofstrasse 1',
  zip: '6003',
  city: 'Luzern',
  country: 'Schweiz',
});

describe('CompanyCustomer', () => {
  it('AK-05.1: erscheint in der Kundenliste als "Muster AG"', () => {
    const customer = new CompanyCustomer(MUSTER_AG);

    expect(customer).toBeInstanceOf(Customer);
    expect(customer.displayName()).toBe('Muster AG');
    expect(customer.address.city).toBe('Luzern');
  });

  it('AK-05.2: lehnt einen leeren Firmennamen ab und markiert das Feld', () => {
    const error = captureError(() => new CompanyCustomer({ ...MUSTER_AG, companyName: '' }));

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe('companyName');
    expect(error.message).toBe('Bitte einen Firmennamen eingeben.');
  });

  it('AK-05.2: meldet den leeren Firmennamen vor einer fehlenden Strasse', () => {
    const error = captureError(() => new CompanyCustomer({ ...MUSTER_AG, companyName: ' ', street: '' }));

    expect(error.field).toBe('companyName');
  });

  it('AK-05.3: lehnt bei "Schweiz" die PLZ "600" ab', () => {
    const error = captureError(() => new CompanyCustomer({ ...MUSTER_AG, zip: '600' }));

    expect(error.field).toBe('zip');
    expect(error.message).toBe('PLZ muss 4 Ziffern haben');
  });

  it('AK-05.4: speichert ohne Kontaktperson und UID-Nummer', () => {
    const customer = new CompanyCustomer(MUSTER_AG);

    expect(customer.contactPerson).toBe('');
    expect(customer.uidNumber).toBe('');
  });

  it('FR-07: übernimmt Kontaktperson und UID-Nummer ohne Leerzeichen am Rand', () => {
    const customer = new CompanyCustomer({ ...MUSTER_AG, contactPerson: ' Anna Muster ', uidNumber: ' CHE-123.456.789 ' });

    expect(customer.contactPerson).toBe('Anna Muster');
    expect(customer.uidNumber).toBe('CHE-123.456.789');
  });

  it('FR-07: lehnt eine Kontaktperson ab, die kein Text ist', () => {
    const error = captureError(() => new CompanyCustomer({ ...MUSTER_AG, contactPerson: 42 }));

    expect(error.field).toBe('contactPerson');
  });

  it.each(['companyName', 'contactPerson', 'uidNumber'])('A-15: lehnt im Feld %s mehr als 100 Zeichen ab', (field) => {
    const error = captureError(() => new CompanyCustomer({ ...MUSTER_AG, [field]: 'A'.repeat(101) }));

    expect(error.field).toBe(field);
    expect(error.message).toBe('Bitte höchstens 100 Zeichen eingeben.');
  });

  it('FR-07: lehnt eine Adresse ohne Ort ab', () => {
    const error = captureError(() => new CompanyCustomer({ ...MUSTER_AG, city: '' }));

    expect(error.field).toBe('city');
  });

  it('hat die Art "company"', () => {
    expect(new CompanyCustomer(MUSTER_AG).type).toBe('company');
    expect(CompanyCustomer.TYPE).toBe('company');
  });

  it('liefert alle Werte flach für Repository und API', () => {
    const customer = new CompanyCustomer({ ...MUSTER_AG, id: 3, contactPerson: 'Anna Muster' });

    expect(customer.toValues()).toEqual({
      id: 3,
      userId: 1,
      type: 'company',
      companyName: 'Muster AG',
      contactPerson: 'Anna Muster',
      uidNumber: '',
      street: 'Bahnhofstrasse 1',
      zip: '6003',
      city: 'Luzern',
      country: 'Schweiz',
    });
  });
});
