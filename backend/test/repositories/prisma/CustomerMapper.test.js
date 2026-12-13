import { describe, expect, it } from 'vitest';
import { CustomerMapper } from '../../../src/repositories/prisma/CustomerMapper.js';
import { CompanyCustomer } from '../../../src/domain/customer/CompanyCustomer.js';
import { PrivateCustomer } from '../../../src/domain/customer/PrivateCustomer.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';

/** Zeile eines Firmenkunden, wie Prisma sie liefert: Felder des Privatkunden sind null. */
const COMPANY_RECORD = Object.freeze({
  id: 4,
  userId: 1,
  type: 'company',
  companyName: 'Muster AG',
  contactPerson: null,
  uidNumber: null,
  firstName: null,
  lastName: null,
  street: 'Bahnhofstrasse 1',
  zip: '6003',
  city: 'Luzern',
  country: 'Schweiz',
  demoKey: null,
});

describe('CustomerMapper', () => {
  const mapper = new CustomerMapper();

  it('AK-05.4: erzeugt aus einer Zeile mit leerer Kontaktperson einen Firmenkunden', () => {
    const customer = mapper.toDomain(COMPANY_RECORD);

    expect(customer).toBeInstanceOf(CompanyCustomer);
    expect(customer.id).toBe(4);
    expect(customer.displayName()).toBe('Muster AG');
    expect(customer.contactPerson).toBe('');
  });

  it('AK-06.1: erzeugt aus einer Zeile mit type "private" einen Privatkunden', () => {
    const record = { ...COMPANY_RECORD, type: 'private', companyName: null, firstName: 'Hans', lastName: 'Meier' };

    const customer = mapper.toDomain(record);

    expect(customer).toBeInstanceOf(PrivateCustomer);
    expect(customer.displayName()).toBe('Meier Hans');
  });

  it('lehnt eine Zeile mit unbekannter Art ab', () => {
    expect(() => mapper.toDomain({ ...COMPANY_RECORD, type: 'firma' })).toThrow(ValidationError);
  });

  it('liefert die Daten für Prisma ohne ID und ohne Felder der anderen Art', () => {
    const customer = new CompanyCustomer({ ...COMPANY_RECORD, contactPerson: 'Anna Muster' });

    expect(mapper.toPersistence(customer)).toEqual({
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
