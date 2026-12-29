import { beforeEach, describe, expect, it } from 'vitest';
import { DayListService } from '../../src/services/DayListService.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { createCustomer } from '../../src/domain/customer/customerTypes.js';
import { EntryChangeSet } from '../../src/domain/overlaps/EntryChangeSet.js';
import { Project } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../src/domain/timeEntries/TimeRange.js';
import { ValidationError } from '../../src/domain/errors/ValidationError.js';
import { FixedClock } from '../support/FixedClock.js';
import { runAfterFirstRead } from '../support/runAfterFirstRead.js';

const USER_ID = 1;
const OTHER_USER_ID = 2;

/** Zeitpunkt in Schweizer Winterzeit, zum Beispiel at('2026-11-23T08:00'). */
const at = (value) => new Date(`${value}+01:00`);

describe('DayListService (#75)', () => {
  let repositories;
  let clock;
  let service;
  let website;
  let hosting;

  beforeEach(async () => {
    repositories = new InMemoryRepositories();
    clock = new FixedClock(at('2026-11-24T20:00'));
    service = createService(repositories);

    const musterAg = await addCustomer(USER_ID, { type: 'company', companyName: 'Muster AG' });
    const meier = await addCustomer(USER_ID, { type: 'private', firstName: 'Hans', lastName: 'Meier' });
    website = await addProject(USER_ID, musterAg, 'Website');
    hosting = await addProject(USER_ID, meier, 'Hosting');
  });

  function createService(source, overrides = {}) {
    return new DayListService({
      timeEntryRepository: source.timeEntries,
      projectRepository: source.projects,
      customerRepository: source.customers,
      clock,
      ...overrides,
    });
  }

  async function addCustomer(userId, values) {
    const address = { street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz' };
    return repositories.customers.create(createCustomer({ ...address, ...values, id: null, userId }));
  }

  async function addProject(userId, customer, name) {
    return repositories.projects.add(new Project({ userId, customerId: customer.id, name, targetHours: 40 }));
  }

  async function addEntry(project, description, start, end) {
    let range = new TimeRange(at(start));
    if (end !== undefined) {
      range = new TimeRange(at(start), at(end));
    }
    const { entry } = await repositories.timeEntries.add(new TimeEntry({
      userId: project.userId, projectId: project.id, description, range,
    }));
    return entry;
  }

  describe('dayList', () => {
    it('AK-23.1: Gegeben zwei Einträge, dann zeigt jede Zeile Dauer, Kunde, Projekt und Beschreibung, sortiert nach Beginn', async () => {
      await addEntry(hosting, 'Server', '2026-11-23T13:00', '2026-11-23T15:15');
      await addEntry(website, 'Analyse', '2026-11-23T08:00', '2026-11-23T09:30');

      const { day, rows } = await service.dayList(USER_ID, '2026-11-23');

      expect(day.isoDate).toBe('2026-11-23');
      expect(rows.map((row) => ({
        description: row.entry.description,
        start: row.entry.range.start,
        durationMinutes: row.durationMinutes,
        customerName: row.customerName,
        projectName: row.projectName,
      }))).toEqual([
        {
          description: 'Analyse', start: at('2026-11-23T08:00'), durationMinutes: 90,
          customerName: 'Muster AG', projectName: 'Website',
        },
        {
          description: 'Server', start: at('2026-11-23T13:00'), durationMinutes: 135,
          customerName: 'Meier Hans', projectName: 'Hosting',
        },
      ]);
    });

    it('AK-23.2: Gegeben die Einträge 08:00–09:30 und 13:00–15:15, dann ist die Tagessumme 3:45', async () => {
      await addEntry(website, 'Analyse', '2026-11-23T08:00', '2026-11-23T09:30');
      await addEntry(website, 'Umsetzung', '2026-11-23T13:00', '2026-11-23T15:15');

      const { totalMinutes } = await service.dayList(USER_ID, '2026-11-23');

      expect(totalMinutes).toBe(225);
    });

    it('AK-23.3: Gegeben 23.11. 22:00 bis 24.11. 02:00, dann steht er an beiden Tagen mit 2:00 von 4:00', async () => {
      await addEntry(website, 'Nachtarbeit', '2026-11-23T22:00', '2026-11-24T02:00');

      const nov23 = await service.dayList(USER_ID, '2026-11-23');
      const nov24 = await service.dayList(USER_ID, '2026-11-24');

      for (const { rows, totalMinutes } of [nov23, nov24]) {
        expect(rows).toMatchObject([{ dayMinutes: 120, durationMinutes: 240, projectName: 'Website' }]);
        expect(rows[0].entry.description).toBe('Nachtarbeit');
        expect(totalMinutes).toBe(120);
      }
    });

    it('AK-23.4 / A-18: Gegeben eine Zeit läuft seit 08:00 und es ist 10:30, dann erscheint sie offen und zählt 2:30', async () => {
      clock.setTo(at('2026-11-23T10:30'));
      await addEntry(website, 'Analyse', '2026-11-23T08:00');

      const { rows, totalMinutes } = await service.dayList(USER_ID, '2026-11-23');

      expect(rows).toHaveLength(1);
      expect(rows[0].entry.isOpen()).toBe(true);
      expect(rows[0].durationMinutes).toBe(150);
      expect(totalMinutes).toBe(150);
    });

    it('A-18: Gegeben eine Zeit läuft seit drei Tagen, dann steht sie auch heute in der Liste, obwohl sie vor dem Suchfenster beginnt', async () => {
      clock.setTo(at('2026-11-25T09:00'));
      await addEntry(website, 'Vergessen', '2026-11-22T17:00');

      const { rows, totalMinutes } = await service.dayList(USER_ID, '2026-11-25');

      expect(rows).toMatchObject([{ dayMinutes: 540, durationMinutes: 3840 }]);
      expect(totalMinutes).toBe(540);
    });

    it('A-18: Gegeben eine laufende Zeit im Suchfenster, dann zählt sie nur einmal', async () => {
      clock.setTo(at('2026-11-23T10:00'));
      await addEntry(website, 'Analyse', '2026-11-23T08:00');

      const { rows, totalMinutes } = await service.dayList(USER_ID, '2026-11-23');

      expect(rows).toHaveLength(1);
      expect(totalMinutes).toBe(120);
    });

    it('AK-23.2: Gegeben eine Korrektur speichert während des Lesens, dann zählt keine Zeit doppelt', async () => {
      clock.setTo(at('2026-11-23T10:00'));
      const existing = await addEntry(website, 'Umsetzung', '2026-11-23T08:00', '2026-11-23T10:00');
      const changes = new EntryChangeSet(new TimeEntry({
        userId: USER_ID, projectId: hosting.id, description: 'Laufend', range: new TimeRange(at('2026-11-23T09:00')),
      }));
      changes.update(new TimeEntry({
        id: existing.id, userId: USER_ID, projectId: website.id, description: 'Umsetzung',
        range: new TimeRange(at('2026-11-23T08:00'), at('2026-11-23T09:00')),
      }));
      const correct = () => repositories.timeEntries.applyChanges(USER_ID, () => changes);

      const { rows, totalMinutes } = await createService(repositories, {
        timeEntryRepository: runAfterFirstRead(repositories.timeEntries, correct),
      }).dayList(USER_ID, '2026-11-23');

      expect(await repositories.timeEntries.list(USER_ID)).toHaveLength(2);
      expect(totalMinutes).toBe(120);
      expect(rows.map(({ entry }) => entry.description)).toEqual(['Umsetzung']);
    });

    it('FR-26: Gegeben kein Datum, dann zeigt er den heutigen Tag in Europe/Zurich', async () => {
      clock.setTo(new Date('2026-11-23T23:30:00Z'));

      const { day } = await service.dayList(USER_ID);

      expect(day.isoDate).toBe('2026-11-24');
    });

    it('US-23: Gegeben ein Tag ohne Einträge, dann ist die Liste leer und die Summe 0', async () => {
      const { rows, totalMinutes } = await service.dayList(USER_ID, '2026-11-23');

      expect(rows).toEqual([]);
      expect(totalMinutes).toBe(0);
    });

    it('NFR-02 / NFR-03: Gegeben ein ungültiges Datum, dann meldet er das Feld date', async () => {
      await expect(service.dayList(USER_ID, '2026-02-30')).rejects.toThrow(ValidationError);
      await expect(service.dayList(USER_ID, '2026-02-30')).rejects.toMatchObject({ field: 'date' });
    });

    it('FR-01 / NFR-06: Gegeben Einträge eines anderen Benutzers, dann fehlen sie in Liste und Summe', async () => {
      const otherCustomer = await addCustomer(OTHER_USER_ID, { type: 'company', companyName: 'Fremd AG' });
      const otherProject = await addProject(OTHER_USER_ID, otherCustomer, 'Fremd');
      await addEntry(otherProject, 'Fremde Arbeit', '2026-11-23T08:00', '2026-11-23T09:00');

      const { rows, totalMinutes } = await service.dayList(USER_ID, '2026-11-23');

      expect(rows).toEqual([]);
      expect(totalMinutes).toBe(0);
    });

    it('US-23: Gegeben mehrere Einträge desselben Projekts, dann lädt er Projekt und Kunde nur einmal', async () => {
      await addEntry(website, 'Analyse', '2026-11-23T08:00', '2026-11-23T09:00');
      await addEntry(website, 'Umsetzung', '2026-11-23T10:00', '2026-11-23T11:00');
      const calls = { projects: 0, customers: 0 };
      const counting = createService(repositories, {
        projectRepository: { findById: (...args) => { calls.projects += 1; return repositories.projects.findById(...args); } },
        customerRepository: { findById: (...args) => { calls.customers += 1; return repositories.customers.findById(...args); } },
      });

      const { rows } = await counting.dayList(USER_ID, '2026-11-23');

      expect(rows).toHaveLength(2);
      expect(calls).toEqual({ projects: 1, customers: 1 });
    });

    it('Gegeben ein Eintrag ohne Projekt, dann meldet er einen unerwarteten Fehler statt einer leeren Zeile', async () => {
      await addEntry(website, 'Analyse', '2026-11-23T08:00', '2026-11-23T09:00');
      const broken = createService(repositories, { projectRepository: { findById: async () => null } });

      await expect(broken.dayList(USER_ID, '2026-11-23')).rejects.toThrow('Projekt');
    });
  });
});
