import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPrismaClient } from '../../../src/repositories/prisma/createPrismaClient.js';
import { isUniqueConstraintViolation } from '../../../src/repositories/prisma/prismaErrors.js';
import { PrismaCustomerRepository } from '../../../src/repositories/prisma/PrismaCustomerRepository.js';
import { CustomerMapper } from '../../../src/repositories/prisma/CustomerMapper.js';
import { BusinessRuleError } from '../../../src/domain/errors/BusinessRuleError.js';
import { createTestDatabase } from '../../support/createTestDatabase.js';

describe('Migrationen auf einer frischen Datenbank', () => {
  let database;
  let prisma;

  beforeAll(async () => {
    database = await createTestDatabase();
    prisma = createPrismaClient(database);
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await database.remove();
  });

  it('legen die Tabelle User an', async () => {
    const user = await prisma.user.create({ data: { username: 'anna.muster', passwordHash: '$2b$12$platzhalter' } });

    expect(user).toEqual({ id: expect.any(Number), username: 'anna.muster', passwordHash: '$2b$12$platzhalter' });
  });

  it('#78 / FR-11: bindet Projekte an einen Kunden desselben Benutzers', async () => {
    const user = await prisma.user.create({ data: { username: 'timeentry.owner', passwordHash: 'test-hash' } });
    const customer = await prisma.customer.create({
      data: {
        userId: user.id, type: 'company', companyName: 'Muster AG',
        street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz',
      },
    });
    const project = await prisma.project.create({
      data: { userId: user.id, customerId: customer.id, name: 'Website', targetHours: 40 },
    });
    const entry = await prisma.timeEntry.create({
      data: {
        userId: user.id,
        projectId: project.id,
        description: 'Umsetzung',
        start: new Date('2026-12-08T08:00:00Z'),
        end: new Date('2026-12-08T09:00:00Z'),
      },
    });

    expect(entry).toMatchObject({ userId: user.id, projectId: project.id, description: 'Umsetzung' });

    const otherUser = await prisma.user.create({ data: { username: 'timeentry.other', passwordHash: 'test-hash' } });
    const otherCustomer = await prisma.customer.create({
      data: {
        userId: otherUser.id, type: 'company', companyName: 'Fremde AG',
        street: 'Bahnhofstrasse 2', zip: '6003', city: 'Luzern', country: 'Schweiz',
      },
    });
    await expect(prisma.project.create({
      data: { userId: user.id, customerId: otherCustomer.id, name: 'Fremdes Projekt', targetHours: 40 },
    })).rejects.toMatchObject({ code: 'P2003' });
    await expect(prisma.customer.delete({ where: { id: customer.id } }))
      .rejects.toMatchObject({ code: 'P2003' });
    const customerRepository = new PrismaCustomerRepository({ prisma, mapper: new CustomerMapper() });
    await expect(customerRepository.delete(user.id, customer.id))
      .rejects.toThrow(BusinessRuleError);
    expect(await prisma.customer.findUnique({ where: { id: customer.id } })).not.toBeNull();
  });

  it('FR-02 (Unique-Index): lassen denselben Benutzernamen nicht doppelt zu', async () => {
    await prisma.user.create({ data: { username: 'max.muster', passwordHash: 'a' } });

    const error = await prisma.user.create({ data: { username: 'max.muster', passwordHash: 'b' } }).catch((e) => e);

    expect(isUniqueConstraintViolation(error)).toBe(true);
    expect(await prisma.user.count({ where: { username: 'max.muster' } })).toBe(1);
  });

  it('legen die Tabelle Customer an, mit leeren Feldern für die andere Art', async () => {
    const user = await prisma.user.create({ data: { username: 'kunden.test', passwordHash: 'a' } });

    const customer = await prisma.customer.create({
      data: {
        userId: user.id,
        type: 'company',
        companyName: 'Muster AG',
        street: 'Bahnhofstrasse 1',
        zip: '6003',
        city: 'Luzern',
        country: 'Schweiz',
      },
    });

    expect(customer).toMatchObject({ type: 'company', companyName: 'Muster AG', firstName: null, demoKey: null });
  });

  it('FR-01 (Fremdschlüssel): speichern keinen Kunden ohne bestehenden Benutzer', async () => {
    const data = { userId: 999999, type: 'company', companyName: 'X', street: 'S', zip: '6003', city: 'O', country: 'Schweiz' };

    await expect(prisma.customer.create({ data })).rejects.toThrow();
  });

  it('löschen mit dem Benutzer auch seine Kunden', async () => {
    const user = await prisma.user.create({ data: { username: 'cascade.test', passwordHash: 'a' } });
    const data = { userId: user.id, type: 'private', firstName: 'Hans', lastName: 'Meier', street: 'S', zip: '6300', city: 'Zug', country: 'Schweiz' };
    await prisma.customer.create({ data });

    await prisma.user.delete({ where: { id: user.id } });

    expect(await prisma.customer.count({ where: { userId: user.id } })).toBe(0);
  });

  it('lassen denselben demoKey nicht doppelt zu', async () => {
    const user = await prisma.user.create({ data: { username: 'demokey.test', passwordHash: 'a' } });
    const data = { userId: user.id, type: 'company', companyName: 'X', street: 'S', zip: '6003', city: 'O', country: 'Schweiz', demoKey: 'kunde-1' };
    await prisma.customer.create({ data });

    const error = await prisma.customer.create({ data }).catch((e) => e);

    expect(isUniqueConstraintViolation(error)).toBe(true);
  });
});
