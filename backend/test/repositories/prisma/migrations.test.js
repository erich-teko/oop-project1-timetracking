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

  it('#78: erzeugt Projekt- und Zeiteintragstabellen mit Benutzerbezug', async () => {
    const user = await prisma.user.create({ data: { username: 'timeentry.owner', passwordHash: 'test-hash' } });
    const project = await prisma.project.create({
      data: { userId: user.id, customerId: 1, name: 'Website', targetHours: 40 },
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
  });

  it('FR-02 (Unique-Index): lassen denselben Benutzernamen nicht doppelt zu', async () => {
    await prisma.user.create({ data: { username: 'max.muster', passwordHash: 'a' } });

    const error = await prisma.user.create({ data: { username: 'max.muster', passwordHash: 'b' } }).catch((e) => e);

    expect(isUniqueConstraintViolation(error)).toBe(true);
    expect(await prisma.user.count({ where: { username: 'max.muster' } })).toBe(1);
  });
});
