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
});
