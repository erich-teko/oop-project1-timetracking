import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectOverviewService } from '../../src/services/ProjectOverviewService.js';
import { ProjectService } from '../../src/services/ProjectService.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { CompanyCustomer } from '../../src/domain/customer/CompanyCustomer.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../src/domain/timeEntries/TimeRange.js';
import { FixedClock } from '../support/FixedClock.js';

describe('ProjectOverviewService (US-13)', () => {
  let repos;
  let projects;
  let overview;
  let clock;
  let project;

  beforeEach(async () => {
    repos = new InMemoryRepositories();
    for (const userId of [1, 2]) {
      await repos.customers.create(new CompanyCustomer({
        userId, companyName: 'Muster AG', street: 'Bahnhofstrasse 1',
        zip: '6003', city: 'Luzern', country: 'Schweiz',
      }));
    }
    clock = new FixedClock('2026-12-03T09:00:59Z');
    projects = new ProjectService({ projects: repos.projects, customers: repos.customers });
    overview = new ProjectOverviewService({ projects: repos.projects, timeEntries: repos.timeEntries, clock });
    project = await projects.create(1, {
      customerId: 1, name: 'Website', targetHours: 40, description: 'Neue Website\nmit Kontaktformular',
    });
  });

  async function record(project, start, end) {
    return repos.timeEntries.add(new TimeEntry({
      userId: project.userId, projectId: project.id, description: 'Arbeit',
      range: new TimeRange(new Date(start), new Date(end)),
    }));
  }

  it('AK-13.1 / AK-13.5: erhält Projektdaten und vollständige Beschreibung, ohne Zeiten mit Nullbudget', async () => {
    const [row] = await overview.list(1);
    expect(row.project).toMatchObject({
      id: project.id, customerId: 1, name: 'Website', status: 'ACTIVE', targetHours: 40,
      description: 'Neue Website\nmit Kontaktformular',
    });
    expect(row.budget).toMatchObject({ actualMinutes: 0, budgetPercent: 0, isOverBudget: false });
  });

  it('AK-13.2 / AK-11.1: berechnet nach Zielstundenänderung neu und erhält abgeschlossene Projekte', async () => {
    await record(project, '2026-12-01T00:00Z', '2026-12-02T00:00Z');
    await record(project, '2026-12-02T00:00Z', '2026-12-02T06:00Z');
    expect((await overview.list(1))[0].budget).toMatchObject({ actualMinutes: 1800, budgetPercent: 75 });
    await projects.update(1, project.id, { name: 'Website', targetHours: 60 });
    expect((await overview.list(1))[0].budget.budgetPercent).toBe(50);
    await projects.close(1, project.id);
    expect((await overview.list(1))[0]).toMatchObject({ project: { status: 'CLOSED' }, budget: { actualMinutes: 1800 } });
    expect(await overview.list(1, { activeOnly: true })).toEqual([]);
  });

  it('AK-13.3: 105 Prozent sperren weder einen neuen Eintrag noch das Stoppen', async () => {
    await record(project, '2026-12-01T00:00Z', '2026-12-02T00:00Z');
    await record(project, '2026-12-02T00:00Z', '2026-12-02T18:00Z');
    expect((await overview.list(1))[0].budget).toMatchObject({ actualMinutes: 2520, budgetPercent: 105, isOverBudget: true });
    const { entry } = await repos.timeEntries.add(TimeEntry.start(1, project, 'Weitere Arbeit', clock.now()));
    clock.setTo('2026-12-03T10:00Z');
    entry.stop(clock.now());
    await repos.timeEntries.update(entry);
    expect((await overview.list(1))[0].budget.actualMinutes).toBe(2580);
  });

  it('AK-13.4: eine Stunde bei drei Zielstunden ergibt 33 Prozent', async () => {
    await projects.update(1, project.id, { name: 'Website', targetHours: 3 });
    await record(project, '2026-12-01T08:00Z', '2026-12-01T09:00Z');
    expect((await overview.list(1))[0].budget.budgetPercent).toBe(33);
  });

  it('A-18 / FR-17: verwendet eine Clock-Abfrage und zählt laufende Zeit bei erneutem Laden weiter', async () => {
    await repos.timeEntries.add(TimeEntry.start(1, project, 'Arbeit', new Date('2026-12-01T08:00Z')));
    const now = vi.spyOn(clock, 'now');
    const listProjects = vi.spyOn(repos.projects, 'list');
    const listEntries = vi.spyOn(repos.timeEntries, 'list');
    expect((await overview.list(1))[0].budget.actualMinutes).toBe(2940);
    expect(now).toHaveBeenCalledTimes(1);
    expect(listProjects).toHaveBeenCalledExactlyOnceWith(1, undefined);
    expect(listEntries).toHaveBeenCalledExactlyOnceWith(1);
    clock.setTo('2026-12-03T09:01:59Z');
    expect((await overview.list(1))[0].budget.actualMinutes).toBe(2941);
    expect((await repos.timeEntries.findOpen(1)).isOpen()).toBe(true);
  });

  it('NFR-06 / FR-17: trennt Benutzer und Projekte bei allen Summen', async () => {
    const other = await projects.create(1, { customerId: 1, name: 'Hosting', targetHours: 2 });
    const foreign = await projects.create(2, { customerId: 2, name: 'Fremdes Projekt', targetHours: 1 });
    await record(project, '2026-12-01T08:00Z', '2026-12-01T09:00Z');
    await record(other, '2026-12-01T09:00Z', '2026-12-01T11:00Z');
    await record(foreign, '2026-12-01T08:00Z', '2026-12-01T18:00Z');
    const ownRows = await overview.list(1);
    expect(ownRows).toHaveLength(2);
    expect(ownRows.find((row) => row.project.id === project.id).budget.actualMinutes).toBe(60);
    expect(ownRows.find((row) => row.project.id === other.id).budget.actualMinutes).toBe(120);
    expect((await overview.list(2))[0].budget.actualMinutes).toBe(600);
    expect(await overview.list(3)).toEqual([]);
  });
});
