import { beforeEach, describe, expect, it } from 'vitest';
import { ProjectReportService } from '../../src/services/ProjectReportService.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { createCustomer } from '../../src/domain/customer/customerTypes.js';
import { NotFoundError } from '../../src/domain/errors/NotFoundError.js';
import { ValidationError } from '../../src/domain/errors/ValidationError.js';
import { Project } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../src/domain/timeEntries/TimeRange.js';
import { FixedClock } from '../support/FixedClock.js';
import { runAfterFirstRead } from '../support/runAfterFirstRead.js';

const USER_ID = 1;
const OTHER_USER_ID = 2;
const UNKNOWN_PROJECT_ID = 999;
const DESCRIPTION = 'Neue Website\nmit Kontaktformular';

/** Zeitpunkt in Schweizer Winterzeit, zum Beispiel at('2026-11-23T08:00'). */
const at = (value) => new Date(`${value}+01:00`);

describe('ProjectReportService (#77)', () => {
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
    website = await addProject(musterAg, 'Website');
    hosting = await addProject(musterAg, 'Hosting');
  });

  function createService(overrides = {}) {
    return new ProjectReportService({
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
    return repositories.projects.add(new Project({
      userId: customer.userId, customerId: customer.id, name, description: DESCRIPTION, targetHours: 40,
    }));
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

  function novemberReport(project, reportService = service) {
    return reportService.projectReport(USER_ID, { projectId: project.id, from: '2026-11-01', to: '2026-11-30' });
  }

  it('AK-25.1: liefert alle Einträge des Projekts im Zeitraum und deren Summe', async () => {
    await addEntry(website, '2026-11-23T13:00', '2026-11-23T15:15');
    await addEntry(website, '2026-11-23T08:00', '2026-11-23T09:30');
    await addEntry(hosting, '2026-11-24T08:00', '2026-11-24T09:00');
    await addEntry(website, '2026-12-01T08:00', '2026-12-01T09:00');

    const report = await novemberReport(website);

    expect(report.period.firstDay.isoDate).toBe('2026-11-01');
    expect(report.period.lastDay.isoDate).toBe('2026-11-30');
    expect(report.rows.map(({ entry }) => entry.range.start)).toEqual([at('2026-11-23T08:00'), at('2026-11-23T13:00')]);
    expect(report.rows.map(({ periodMinutes }) => periodMinutes)).toEqual([90, 135]);
    expect(report.totalMinutes).toBe(225);
  });

  it('AK-25.2: Gegeben 40 Zielstunden und Zeiten auch ausserhalb des Zeitraums, dann gilt das Budget für das ganze Projekt', async () => {
    await addEntry(website, '2026-10-05T08:00', '2026-10-05T18:00');
    await addEntry(website, '2026-11-23T08:00', '2026-11-23T18:00');
    await addEntry(website, '2026-12-01T08:00', '2026-12-01T18:00');
    await addEntry(hosting, '2026-11-24T08:00', '2026-11-24T18:00');

    const report = await novemberReport(website);

    expect(report.totalMinutes).toBe(600);
    expect(report.project.targetHours).toBe(40);
    expect(report.budget.actualMinutes).toBe(1800);
    expect(report.budget.budgetPercent).toBe(75);
    expect(report.budget.isOverBudget).toBe(false);
  });

  it('AK-25.3: Gegeben das Bis-Datum liegt vor dem Von-Datum, dann meldet er das Feld "to"', async () => {
    const report = service.projectReport(USER_ID, { projectId: website.id, from: '2026-11-30', to: '2026-11-01' });

    await expect(report).rejects.toBeInstanceOf(ValidationError);
    await expect(report).rejects.toMatchObject({
      field: 'to', message: 'Bis-Datum muss nach dem Von-Datum liegen',
    });
  });

  it('AK-25.4: Gegeben 30.11. 22:00 bis 01.12. 02:00, dann zählen 2:00 zum Zeitraum und 4:00 zur Ist-Zeit', async () => {
    await addEntry(website, '2026-11-30T22:00', '2026-12-01T02:00');

    const report = await novemberReport(website);

    expect(report.rows).toHaveLength(1);
    expect(report.rows[0]).toMatchObject({ periodMinutes: 120, durationMinutes: 240 });
    expect(report.totalMinutes).toBe(120);
    expect(report.budget.actualMinutes).toBe(240);
  });

  it('AK-25.5: liefert Kunde, Projektname und die vollständige Auftragsbeschreibung', async () => {
    const report = await novemberReport(website);

    expect(report.customerName).toBe('Muster AG');
    expect(report.project.name).toBe('Website');
    expect(report.project.description).toBe(DESCRIPTION);
  });

  it('AK-25.1: Gegeben keine Zeiten, dann ist die Liste leer und alle Summen sind 0', async () => {
    const report = await novemberReport(website);

    expect(report.rows).toEqual([]);
    expect(report.totalMinutes).toBe(0);
    expect(report.budget.actualMinutes).toBe(0);
    expect(report.budget.budgetPercent).toBe(0);
  });

  it('A-25: wertet auch ein abgeschlossenes Projekt aus', async () => {
    await addEntry(website, '2026-11-23T08:00', '2026-11-23T09:30');
    await repositories.projects.close(website);

    const report = await novemberReport(website);

    expect(report.project.isClosed()).toBe(true);
    expect(report.totalMinutes).toBe(90);
  });

  it('A-18: Gegeben eine laufende Zeit, dann zählt sie im Zeitraum und in der Ist-Zeit bis jetzt', async () => {
    clock = new FixedClock(at('2026-11-23T09:15'));
    await addEntry(website, '2026-11-23T08:00');

    const report = await novemberReport(website, createService());

    expect(report.totalMinutes).toBe(75);
    expect(report.budget.actualMinutes).toBe(75);
  });

  it('AK-25.2: Gegeben eine Zeit wird während der Auswertung gespeichert, dann passen Summe und Ist-Zeit zusammen', async () => {
    await addEntry(website, '2026-11-23T08:00', '2026-11-23T09:30');
    const timeEntryRepository = runAfterFirstRead(
      repositories.timeEntries,
      () => addEntry(website, '2026-11-24T08:00', '2026-11-24T09:00'),
    );

    const report = await novemberReport(website, createService({ timeEntryRepository }));

    expect(report.totalMinutes).toBe(90);
    expect(report.budget.actualMinutes).toBe(90);
  });

  it('NFR-06: Gegeben ein fremdes oder unbekanntes Projekt, dann lautet die Meldung gleich', async () => {
    const otherCustomer = await addCustomer(OTHER_USER_ID, { type: 'company', companyName: 'Fremde AG' });
    const otherProject = await addProject(otherCustomer, 'Geheim');

    for (const projectId of [otherProject.id, UNKNOWN_PROJECT_ID]) {
      const report = service.projectReport(USER_ID, { projectId, from: '2026-11-01', to: '2026-11-30' });
      await expect(report).rejects.toBeInstanceOf(NotFoundError);
      await expect(report).rejects.toThrow('Projekt nicht gefunden.');
    }
  });

  it('Gegeben ein Projekt ohne Kunde, dann meldet er einen technischen Fehler', async () => {
    const brokenService = createService({ customerRepository: { findById: async () => null } });

    await expect(novemberReport(website, brokenService)).rejects.toThrow(
      `Kunde ${website.customerId} zum Projekt ${website.id} fehlt.`,
    );
  });
});
