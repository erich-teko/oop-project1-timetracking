import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { InMemoryCustomerRepository } from '../../src/repositories/InMemoryCustomerRepository.js';
import { PrismaCustomerRepository } from '../../src/repositories/prisma/PrismaCustomerRepository.js';
import { CustomerMapper } from '../../src/repositories/prisma/CustomerMapper.js';
import { createPrismaClient } from '../../src/repositories/prisma/createPrismaClient.js';
import { createTestDatabase } from '../support/createTestDatabase.js';
import { CompanyCustomer } from '../../src/domain/customer/CompanyCustomer.js';
import { PrivateCustomer } from '../../src/domain/customer/PrivateCustomer.js';

/** Angemeldeter Benutzer und ein anderer Benutzer (FR-01). */
const OWNER_ID = 1;
const OTHER_USER_ID = 2;

/** Werte aus AK-05.1 und AK-06.1. */
const MUSTER_AG = Object.freeze({
  userId: OWNER_ID,
  companyName: 'Muster AG',
  street: 'Bahnhofstrasse 1',
  zip: '6003',
  city: 'Luzern',
  country: 'Schweiz',
});
const HANS_MEIER = Object.freeze({
  userId: OWNER_ID,
  firstName: 'Hans',
  lastName: 'Meier',
  street: 'Seestrasse 5',
  zip: '6300',
  city: 'Zug',
  country: 'Schweiz',
});

/** Eine ID, die es sicher nicht gibt. */
const UNKNOWN_ID = 999999;

/**
 * Vertragstest: Dieselben Tests laufen gegen jede Umsetzung von CustomerRepository.
 * createRepository() liefert vor jedem Test ein Repository ohne Kunden.
 * Die Benutzer OWNER_ID und OTHER_USER_ID müssen bestehen, falls die Datenablage das verlangt.
 */
const implementations = [
  {
    name: 'InMemoryCustomerRepository',
    setUp: async () => ({
      createRepository: async () => new InMemoryCustomerRepository(),
      tearDown: async () => {},
    }),
  },
  {
    name: 'PrismaCustomerRepository',
    setUp: async () => {
      const database = await createTestDatabase();
      const prisma = createPrismaClient(database);
      // Der Fremdschlüssel verlangt, dass die Benutzer bestehen.
      await prisma.user.createMany({
        data: [
          { id: OWNER_ID, username: 'anna.muster', passwordHash: 'platzhalter' },
          { id: OTHER_USER_ID, username: 'max.muster', passwordHash: 'platzhalter' },
        ],
      });
      const createRepository = async () => {
        await prisma.customer.deleteMany();
        return new PrismaCustomerRepository({ prisma, mapper: new CustomerMapper() });
      };
      const tearDown = async () => {
        await prisma.$disconnect();
        await database.remove();
      };
      return { createRepository, tearDown };
    },
  },
];

describe.each(implementations)('Vertrag von CustomerRepository: $name', ({ setUp }) => {
  let context;
  let repository;

  beforeAll(async () => {
    context = await setUp();
  });

  beforeEach(async () => {
    repository = await context.createRepository();
  });

  afterAll(() => context.tearDown());

  describe('create', () => {
    it('AK-05.1: speichert einen Firmenkunden und vergibt eine ID', async () => {
      const saved = await repository.create(new CompanyCustomer(MUSTER_AG));

      expect(saved).toBeInstanceOf(CompanyCustomer);
      expect(Number.isInteger(saved.id)).toBe(true);
      expect(saved.id).toBeGreaterThan(0);
      expect(saved.displayName()).toBe('Muster AG');
    });

    it('AK-06.1: speichert einen Privatkunden mit allen Werten', async () => {
      const saved = await repository.create(new PrivateCustomer(HANS_MEIER));

      const found = await repository.findById(OWNER_ID, saved.id);

      expect(found).toBeInstanceOf(PrivateCustomer);
      expect(found.toValues()).toEqual({ ...HANS_MEIER, id: saved.id, type: 'private' });
    });

    it('AK-05.4: speichert einen Firmenkunden ohne Kontaktperson und UID-Nummer', async () => {
      const saved = await repository.create(new CompanyCustomer(MUSTER_AG));

      const found = await repository.findById(OWNER_ID, saved.id);

      expect(found.contactPerson).toBe('');
      expect(found.uidNumber).toBe('');
    });

    it('vergibt jedem Kunden eine eigene ID', async () => {
      const first = await repository.create(new CompanyCustomer(MUSTER_AG));
      const second = await repository.create(new PrivateCustomer(HANS_MEIER));

      expect(second.id).not.toBe(first.id);
    });

    it('verändert den übergebenen Kunden nicht', async () => {
      const customer = new CompanyCustomer(MUSTER_AG);

      await repository.create(customer);

      expect(customer.id).toBeNull();
    });
  });

  describe('listByUser', () => {
    it('AK-08.3: liefert eine leere Liste, wenn der Benutzer noch keine Kunden hat', async () => {
      expect(await repository.listByUser(OWNER_ID)).toEqual([]);
    });

    it('US-08: liefert alle Kunden des Benutzers mit der richtigen Klasse', async () => {
      await repository.create(new CompanyCustomer(MUSTER_AG));
      await repository.create(new PrivateCustomer(HANS_MEIER));

      const customers = await repository.listByUser(OWNER_ID);

      const names = customers.map((customer) => customer.displayName()).sort();
      expect(names).toEqual(['Meier Hans', 'Muster AG']);
    });

    it('FR-01: liefert keine Kunden eines anderen Benutzers', async () => {
      await repository.create(new CompanyCustomer(MUSTER_AG));
      await repository.create(new CompanyCustomer({ ...MUSTER_AG, userId: OTHER_USER_ID, companyName: 'Fremde AG' }));

      const customers = await repository.listByUser(OWNER_ID);

      expect(customers.map((customer) => customer.displayName())).toEqual(['Muster AG']);
    });
  });

  describe('findById', () => {
    it('liefert null für eine unbekannte ID', async () => {
      expect(await repository.findById(OWNER_ID, UNKNOWN_ID)).toBeNull();
    });

    it('FR-01: liefert null für den Kunden eines anderen Benutzers', async () => {
      const saved = await repository.create(new CompanyCustomer(MUSTER_AG));

      expect(await repository.findById(OTHER_USER_ID, saved.id)).toBeNull();
    });
  });

  describe('update', () => {
    it('AK-07.1: speichert Ort "Zug" und PLZ "6300"', async () => {
      const saved = await repository.create(new CompanyCustomer(MUSTER_AG));

      const updated = await repository.update(saved.withDetails({ ...MUSTER_AG, zip: '6300', city: 'Zug' }));

      expect(updated.address.city).toBe('Zug');
      const found = await repository.findById(OWNER_ID, saved.id);
      expect(found.address.city).toBe('Zug');
      expect(found.address.zip).toBe('6300');
    });

    it('AK-07.3: behält die Art des Kunden', async () => {
      const saved = await repository.create(new PrivateCustomer(HANS_MEIER));

      await repository.update(saved.withDetails({ ...HANS_MEIER, lastName: 'Muster' }));

      const found = await repository.findById(OWNER_ID, saved.id);
      expect(found).toBeInstanceOf(PrivateCustomer);
      expect(found.displayName()).toBe('Muster Hans');
    });

    it('liefert null für einen Kunden, den es nicht mehr gibt', async () => {
      const missing = new CompanyCustomer({ ...MUSTER_AG, id: UNKNOWN_ID });

      expect(await repository.update(missing)).toBeNull();
    });

    it('FR-01: ändert den Kunden eines anderen Benutzers nicht', async () => {
      const saved = await repository.create(new CompanyCustomer(MUSTER_AG));
      const foreign = new CompanyCustomer({ ...MUSTER_AG, id: saved.id, userId: OTHER_USER_ID, city: 'Zug', zip: '6300' });

      expect(await repository.update(foreign)).toBeNull();

      const found = await repository.findById(OWNER_ID, saved.id);
      expect(found.address.city).toBe('Luzern');
    });
  });

  describe('delete', () => {
    it('AK-09.1: entfernt den Kunden aus der Liste', async () => {
      const saved = await repository.create(new CompanyCustomer(MUSTER_AG));

      expect(await repository.delete(OWNER_ID, saved.id)).toBe(true);

      expect(await repository.listByUser(OWNER_ID)).toEqual([]);
    });

    it('liefert false für eine unbekannte ID', async () => {
      expect(await repository.delete(OWNER_ID, UNKNOWN_ID)).toBe(false);
    });

    it('FR-01: löscht den Kunden eines anderen Benutzers nicht', async () => {
      const saved = await repository.create(new CompanyCustomer(MUSTER_AG));

      expect(await repository.delete(OTHER_USER_ID, saved.id)).toBe(false);

      expect(await repository.findById(OWNER_ID, saved.id)).not.toBeNull();
    });
  });
});
