import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPrismaClient } from '../../../src/repositories/prisma/createPrismaClient.js';
import { isUniqueConstraintViolation } from '../../../src/repositories/prisma/prismaErrors.js';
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
