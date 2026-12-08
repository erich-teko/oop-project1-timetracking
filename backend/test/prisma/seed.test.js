import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createPrismaClient } from '../../src/repositories/prisma/createPrismaClient.js';
import { DEMO_USER, seedDemoData } from '../../prisma/seed/demoData.js';
import { createTestDatabase } from '../support/createTestDatabase.js';

const DEMO_USER_PASSWORD = 'kaffeetasseblau';
const MIN_BCRYPT_COST_FACTOR = 10;

describe('seedDemoData auf einer frischen Datenbank', () => {
  let database;
  let prisma;

  beforeAll(async () => {
    database = await createTestDatabase();
    prisma = createPrismaClient(database);
  });

  // Jeder Test beginnt mit leeren Tabellen und hängt nicht von einem anderen ab.
  beforeEach(async () => {
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await database.remove();
  });

  it('legt den Demo-Benutzer mit der ID 1 an, die die API bis #64 verwendet', async () => {
    await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });

    const user = await prisma.user.findUnique({ where: { id: 1 } });
    expect(user.username).toBe('demo');
    expect(DEMO_USER).toEqual({ id: 1, username: 'demo' });
  });

  it('#78: legt die Demo-Zeit mit dem richtigen Benutzer an, ohne sie beim zweiten Seed zu verdoppeln', async () => {
    await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });
    await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });

    const rows = await prisma.timeEntry.findMany({ where: { userId: DEMO_USER.id }, include: { project: true } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ description: 'Startseite umgesetzt', project: { userId: DEMO_USER.id } });
  });

  it('NFR-04: speichert das Passwort nur als bcrypt-Hash mit Kostenfaktor ab 10', async () => {
    await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });

    const { passwordHash } = await prisma.user.findUnique({ where: { id: DEMO_USER.id } });
    expect(passwordHash).not.toContain(DEMO_USER_PASSWORD);
    expect(bcrypt.getRounds(passwordHash)).toBeGreaterThanOrEqual(MIN_BCRYPT_COST_FACTOR);
    expect(await bcrypt.compare(DEMO_USER_PASSWORD, passwordHash)).toBe(true);
  });

  it('lässt sich mehrmals ausführen, ohne den Demo-Benutzer zu verdoppeln', async () => {
    await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });
    await seedDemoData({ prisma, demoUserPassword: 'neues-demo-passwort' });

    const users = await prisma.user.findMany();
    expect(users).toHaveLength(1);
    expect(await bcrypt.compare('neues-demo-passwort', users[0].passwordHash)).toBe(true);
  });

  it.each([undefined, '', '   '])('bricht ohne Passwort "%s" mit klarer Meldung ab und ändert nichts', async (password) => {
    await expect(seedDemoData({ prisma, demoUserPassword: password })).rejects.toThrow(
      'DEMO_USER_PASSWORD fehlt. Bitte in backend/.env setzen, Vorlage ist backend/.env.example.',
    );
    expect(await prisma.user.count()).toBe(0);
  });

  it('überschreibt kein anderes Konto mit der ID 1', async () => {
    await prisma.user.create({ data: { id: 1, username: 'anna.muster', passwordHash: 'hash-von-anna' } });

    await expect(seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD })).rejects.toThrow(
      'Das Konto "anna.muster" mit der ID 1 ist nicht der Demo-Benutzer.',
    );
    expect(await prisma.user.findUnique({ where: { id: 1 } })).toMatchObject({ passwordHash: 'hash-von-anna' });
  });

  it('übernimmt kein Konto "demo" mit einer anderen ID', async () => {
    await prisma.user.create({ data: { id: 7, username: 'demo', passwordHash: 'hash-von-demo' } });

    await expect(seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD })).rejects.toThrow(
      'Das Konto "demo" mit der ID 7 ist nicht der Demo-Benutzer.',
    );
    expect(await prisma.user.count()).toBe(1);
  });
});
