import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createPrismaClient } from '../../src/repositories/prisma/createPrismaClient.js';
import { DEMO_USER, seedDemoData } from '../../prisma/seed/demoData.js';
import { DEMO_CUSTOMERS } from '../../prisma/seed/customerDemo.js';
import { DEMO_TIME_ENTRIES } from '../../prisma/seed/timeEntryDemo.js';
import { CustomerMapper } from '../../src/repositories/prisma/CustomerMapper.js';
import { PrismaRepositories } from '../../src/repositories/prisma/PrismaRepositories.js';
import { DayListService } from '../../src/services/DayListService.js';
import { FixedClock } from '../support/FixedClock.js';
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
    await prisma.timeEntry.deleteMany();
    await prisma.project.deleteMany();
    await prisma.customer.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await database.remove();
  });

  it('legt den Demo-Benutzer mit der ID 1 an', async () => {
    await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });

    const user = await prisma.user.findUnique({ where: { id: 1 } });
    expect(user.username).toBe('demo');
    expect(DEMO_USER).toEqual({ id: 1, username: 'demo' });
  });

  it('#78: legt die Demo-Zeit mit dem richtigen Benutzer an, ohne sie beim zweiten Seed zu verdoppeln', async () => {
    await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });
    await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });

    const rows = await prisma.timeEntry.findMany({
      where: { userId: DEMO_USER.id }, include: { project: { include: { customer: true } } },
    });
    const customer = await prisma.customer.findUnique({ where: { demoKey: 'muster-ag' } });
    expect(rows).toHaveLength(DEMO_TIME_ENTRIES.length);
    expect(rows.find((row) => row.demoKey === 'startseite')).toMatchObject({
      description: 'Startseite umgesetzt',
      project: { userId: DEMO_USER.id, customerId: customer.id, customer: { userId: DEMO_USER.id } },
    });
  });

  describe('Demo-Zeiten für die Tagesliste (#75)', () => {
    function dayListService() {
      return new DayListService({
        ...repositoriesOf(new PrismaRepositories({ prisma })),
        clock: new FixedClock(new Date('2026-11-24T20:00:00+01:00')),
      });
    }

    function repositoriesOf(repositories) {
      return {
        timeEntryRepository: repositories.timeEntries,
        projectRepository: repositories.projects,
        customerRepository: repositories.customers,
      };
    }

    it('AK-23.1 / AK-23.2 / AK-23.3: zeigt am 23.11.2026 drei Einträge mit beiden Kunden und der Tagessumme 5:45', async () => {
      await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });

      const { rows, totalMinutes } = await dayListService().dayList(DEMO_USER.id, '2026-11-23');

      expect(rows.map((row) => [row.entry.description, row.customerName, row.projectName, row.durationMinutes]))
        .toEqual([
          ['Anforderungen besprochen', 'Muster AG', 'Website', 90],
          ['Server eingerichtet', 'Meier Hans', 'Hosting', 135],
          ['Datenbank migriert', 'Meier Hans', 'Hosting', 240],
        ]);
      expect(totalMinutes).toBe(345);
    });

    it('AK-23.3: zeigt den Eintrag über Mitternacht auch am 24.11.2026, mit 2:00', async () => {
      await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });

      const { rows, totalMinutes } = await dayListService().dayList(DEMO_USER.id, '2026-11-24');

      expect(rows.map((row) => [row.entry.description, row.dayMinutes])).toEqual([['Datenbank migriert', 120]]);
      expect(totalMinutes).toBe(120);
    });

    it('FR-21: legt keine offene Zeit an, damit der Demo-Benutzer eine neue Zeit starten kann', async () => {
      await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });

      expect(await prisma.timeEntry.count({ where: { end: null } })).toBe(0);
    });

    it('setzt eine bearbeitete Demo-Zeit nicht zurück', async () => {
      await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });
      await prisma.timeEntry.update({ where: { demoKey: 'tagesliste-morgen' }, data: { description: 'Geändert' } });

      await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });

      expect(await prisma.timeEntry.findUnique({ where: { demoKey: 'tagesliste-morgen' } }))
        .toMatchObject({ description: 'Geändert' });
    });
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

  describe('Demo-Kunden', () => {
    async function customerNames() {
      const records = await prisma.customer.findMany({ where: { userId: DEMO_USER.id }, orderBy: { id: 'asc' } });
      const mapper = new CustomerMapper();
      return records.map((record) => mapper.toDomain(record).displayName());
    }

    it('AK-05.1, AK-06.1: legt "Muster AG" und "Meier Hans" als gültige Kunden des Demo-Benutzers an', async () => {
      await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });

      expect(await customerNames()).toEqual(['Muster AG', 'Meier Hans']);
    });

    it('lässt sich mehrmals ausführen, ohne die Demo-Kunden zu verdoppeln', async () => {
      await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });
      await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });

      expect(await prisma.customer.count()).toBe(DEMO_CUSTOMERS.length);
    });

    it('setzt einen bearbeiteten Demo-Kunden nicht zurück', async () => {
      await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });
      await prisma.customer.update({ where: { demoKey: 'muster-ag' }, data: { city: 'Zug', zip: '6300' } });

      await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });

      expect(await prisma.customer.findUnique({ where: { demoKey: 'muster-ag' } })).toMatchObject({ city: 'Zug' });
    });

    it('legt einen gelöschten Demo-Kunden wieder an', async () => {
      await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });
      // Ein Kunde mit Projekten lässt sich nicht löschen (AK-09.2). Darum zuerst sein Demo-Projekt löschen.
      // Die Datenbank löscht dessen Zeiten mit.
      await prisma.project.delete({ where: { demoKey: 'hosting' } });
      await prisma.customer.delete({ where: { demoKey: 'meier-hans' } });

      await seedDemoData({ prisma, demoUserPassword: DEMO_USER_PASSWORD });

      expect(await customerNames()).toEqual(['Muster AG', 'Meier Hans']);
    });

    it('schreibt keine Kunden, wenn das Passwort fehlt', async () => {
      await expect(seedDemoData({ prisma, demoUserPassword: '' })).rejects.toThrow();

      expect(await prisma.customer.count()).toBe(0);
    });
  });
});
