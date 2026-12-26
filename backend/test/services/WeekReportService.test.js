import { beforeEach, describe, expect, it } from 'vitest';
import { WeekReportService } from '../../src/services/WeekReportService.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { createCustomer } from '../../src/domain/customer/customerTypes.js';
import { EntryChangeSet } from '../../src/domain/overlaps/EntryChangeSet.js';
import { Project } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../src/domain/timeEntries/TimeRange.js';
import { ValidationError } from '../../src/domain/errors/ValidationError.js';
import { FixedClock } from '../support/FixedClock.js';

const USER_ID = 1;
const OTHER_USER_ID = 2;

/** Zeitpunkt in Schweizer Winterzeit, zum Beispiel at('2026-11-23T08:00'). */
const at = (value) => new Date(`${value}+01:00`);

const minutesPerDay = ({ days }) => days.map(({ minutes }) => minutes);

/** Repository, bei dem nach der ersten Abfrage eine andere Änderung gespeichert wird. */
function runAfterFirstRead(repository, change) {
  let isFirstRead = true;
  return new Proxy(repository, {
    get: (target, method) => async (...args) => {
      const result = await target[method](...args);
      if (isFirstRead) {
        isFirstRead = false;
        await change();
      }
      return result;
    },
  });
}

describe('WeekReportService (#76)', () => {
  let repositories;
  let clock;
  let service;
  let website;
  let hosting;

  beforeEach(async () => {
    repositories = new InMemoryRepositories();
    clock = new FixedClock(at('2026-12-07T12:00'));
    service = createService();

    const musterAg = await addCustomer(USER_ID, { type: 'company', companyName: 'Muster AG' });
    const meier = await addCustomer(USER_ID, { type: 'private', firstName: 'Hans', lastName: 'Meier' });
    website = await addProject(musterAg, 'Website');
    hosting = await addProject(meier, 'Hosting');
  });

  function createService(overrides = {}) {
    return new WeekReportService({
      timeEntryRepository: repositories.timeEntries,
      projectRepository: repositories.projects,
      customerRepository: repositories.customers,
      clock,
      ...overrides,
    });
  }

  async function addCustomer(userId, values) {
    const address = { street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz' };
    return repositories.customers.create(createCustomer({ ...address, ...values, id: null, userId }));
  }

  async function addProject(customer, name) {
    return repositories.projects.add(
      new Project({ userId: customer.userId, customerId: customer.id, name, targetHours: 40 }),
    );
  }

  async function addEntry(project, start, end) {
    let range = new TimeRange(at(start));
    if (end !== undefined) {
      range = new TimeRange(at(start), at(end));
    }
    await repositories.timeEntries.add(new TimeEntry({
      userId: project.userId, projectId: project.id, description: 'Umsetzung', range,
    }));
  }

  it('AK-24.1: Gegeben Zeiten am Montag und Sonntag, dann liefert er die Summe pro Tag und die Wochensumme', async () => {
    await addEntry(website, '2026-11-23T08:00', '2026-11-23T09:30');
    await addEntry(hosting, '2026-11-29T13:00', '2026-11-29T15:15');

    const report = await service.weekReport(USER_ID, '2026-11-25');

    expect(report.week.monday.isoDate).toBe('2026-11-23');
    expect(minutesPerDay(report)).toEqual([90, 0, 0, 0, 0, 0, 135]);
    expect(report.totalMinutes).toBe(225);
  });

  it('AK-24.2: liefert die Summe pro Projekt mit Kunde, das Projekt mit der meisten Zeit zuerst', async () => {
    const musterAg = await repositories.customers.findById(USER_ID, website.customerId);
    const app = await addProject(musterAg, 'App');
    await addEntry(website, '2026-11-23T08:00', '2026-11-23T09:30');
    await addEntry(app, '2026-11-23T10:00', '2026-11-23T10:30');
    await addEntry(hosting, '2026-11-23T13:00', '2026-11-23T15:15');
    await addEntry(website, '2026-11-24T08:00', '2026-11-24T09:00');

    const { projects } = await service.weekReport(USER_ID, '2026-11-23');

    expect(projects).toEqual([
      { projectId: website.id, projectName: 'Website', customerName: 'Muster AG', minutes: 150 },
      { projectId: hosting.id, projectName: 'Hosting', customerName: 'Meier Hans', minutes: 135 },
      { projectId: app.id, projectName: 'App', customerName: 'Muster AG', minutes: 30 },
    ]);
  });

  it('AK-24.2 / A-23: Gegeben zwei Projekte mit gleich viel Zeit, dann entscheidet der Name des Kunden', async () => {
    await addEntry(website, '2026-11-23T08:00', '2026-11-23T09:00');
    await addEntry(hosting, '2026-11-23T10:00', '2026-11-23T11:00');

    const { projects } = await service.weekReport(USER_ID, '2026-11-23');

    expect(projects.map(({ customerName }) => customerName)).toEqual(['Meier Hans', 'Muster AG']);
  });

  it('AK-24.2: Gegeben zwei Projekte mit gleichem Namen beim gleichen Kunden, dann entscheidet die ID', async () => {
    const musterAg = await repositories.customers.findById(USER_ID, website.customerId);
    const secondWebsite = await addProject(musterAg, 'Website');
    await addEntry(secondWebsite, '2026-11-23T08:00', '2026-11-23T09:00');
    await addEntry(website, '2026-11-23T10:00', '2026-11-23T11:00');

    const { projects } = await service.weekReport(USER_ID, '2026-11-23');

    expect(projects.map(({ projectId }) => projectId)).toEqual([website.id, secondWebsite.id]);
  });

  it('AK-24.3: Gegeben Sonntag 22:00 bis Montag 01:00, dann zählt der Eintrag in beiden Wochen mit seinem Teil', async () => {
    await addEntry(website, '2026-11-29T22:00', '2026-11-30T01:00');

    const first = await service.weekReport(USER_ID, '2026-11-23');
    const second = await service.weekReport(USER_ID, '2026-11-30');

    expect(first.totalMinutes).toBe(120);
    expect(second.totalMinutes).toBe(60);
  });

  it('A-18: Gegeben eine Zeit läuft seit der Vorwoche, dann zählt sie, obwohl sie vor dem Suchfenster beginnt', async () => {
    clock.setTo(at('2026-11-24T09:00'));
    await addEntry(website, '2026-11-20T17:00');

    const report = await service.weekReport(USER_ID, '2026-11-23');

    expect(minutesPerDay(report)).toEqual([1440, 540, 0, 0, 0, 0, 0]);
  });

  it('A-18: Gegeben eine laufende Zeit in dieser Woche, dann zählt sie nur einmal', async () => {
    clock.setTo(at('2026-11-23T10:00'));
    await addEntry(website, '2026-11-23T08:00');

    expect((await service.weekReport(USER_ID, '2026-11-23')).totalMinutes).toBe(120);
  });

  it('AK-24.1 / AK-24.2: Gegeben eine Korrektur speichert während des Lesens, dann zählt keine Zeit doppelt', async () => {
    clock.setTo(at('2026-11-23T10:00'));
    await addEntry(website, '2026-11-23T08:00', '2026-11-23T10:00');
    const [existing] = await repositories.timeEntries.list(USER_ID);
    const changes = new EntryChangeSet(new TimeEntry({
      userId: USER_ID, projectId: hosting.id, description: 'Laufend', range: new TimeRange(at('2026-11-23T09:00')),
    }));
    changes.update(new TimeEntry({
      id: existing.id, userId: USER_ID, projectId: website.id, description: 'Umsetzung',
      range: new TimeRange(at('2026-11-23T08:00'), at('2026-11-23T09:00')),
    }));
    const correct = () => repositories.timeEntries.applyChanges(USER_ID, () => changes);

    const report = await createService({
      timeEntryRepository: runAfterFirstRead(repositories.timeEntries, correct),
    }).weekReport(USER_ID, '2026-11-23');

    expect(await repositories.timeEntries.list(USER_ID)).toHaveLength(2);
    expect(report.totalMinutes).toBe(120);
    expect(report.projects.map(({ minutes }) => minutes)).toEqual([120]);
  });

  it('A-23 / FR-26: Gegeben kein Datum, dann gilt die aktuelle Woche in Europe/Zurich', async () => {
    clock.setTo(new Date('2026-11-29T23:30:00Z'));

    const { week } = await service.weekReport(USER_ID);

    expect(week.monday.isoDate).toBe('2026-11-30');
  });

  it('NFR-02 / NFR-03: Gegeben ein ungültiges Datum, dann meldet er das Feld date', async () => {
    const result = service.weekReport(USER_ID, '2026-02-30');

    await expect(result).rejects.toThrow(ValidationError);
    await expect(result).rejects.toMatchObject({ field: 'date' });
  });

  it('FR-01 / NFR-06: Gegeben Einträge eines anderen Benutzers, dann zählen sie nicht', async () => {
    const otherCustomer = await addCustomer(OTHER_USER_ID, { type: 'company', companyName: 'Fremd AG' });
    await addEntry(await addProject(otherCustomer, 'Fremd'), '2026-11-23T08:00', '2026-11-23T09:00');

    const report = await service.weekReport(USER_ID, '2026-11-23');

    expect(report.projects).toEqual([]);
    expect(report.totalMinutes).toBe(0);
  });

  it.each([
    ['Projekt', { projectRepository: { findById: async () => null } }],
    ['Kunde', { customerRepository: { findById: async () => null } }],
  ])('Gegeben %s fehlt zu einem Eintrag, dann meldet er einen unerwarteten Fehler', async (name, broken) => {
    await addEntry(website, '2026-11-23T08:00', '2026-11-23T09:00');

    await expect(createService(broken).weekReport(USER_ID, '2026-11-23')).rejects.toThrow(name);
  });
});
