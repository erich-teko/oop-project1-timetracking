import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { PrismaRepositories } from '../../src/repositories/prisma/PrismaRepositories.js';
import { createPrismaClient } from '../../src/repositories/prisma/createPrismaClient.js';
import { createTestDatabase } from '../support/createTestDatabase.js';
import { Project } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../src/domain/timeEntries/TimeRange.js';
import { BusinessRuleError } from '../../src/domain/errors/BusinessRuleError.js';
import { NotFoundError } from '../../src/domain/errors/NotFoundError.js';
import { createCustomer } from '../../src/domain/customer/customerTypes.js';
import { ProjectOverviewService } from '../../src/services/ProjectOverviewService.js';
import { FixedClock } from '../support/FixedClock.js';

const projectFor = (userId) => new Project({ userId, customerId: userId, name: 'Website', targetHours: 40 });
const time = (value) => new Date(`2026-12-08T${value}:00Z`);
const dateTime = (value) => new Date(value);

describe.each(['InMemory', 'Prisma'])('Repository-Vertrag mit %s (#78)', (backend) => {
  let db;
  let prisma;
  let repositories;

  beforeAll(async () => {
    if (backend === 'InMemory') {
      return;
    }
    db = await createTestDatabase();
    prisma = createPrismaClient(db);
    repositories = new PrismaRepositories({ prisma });
  });

  beforeEach(async () => {
    if (backend === 'InMemory') {
      repositories = new InMemoryRepositories();
      for (const userId of [1, 2]) {
        await repositories.customers.create(createCustomer({
          userId, type: 'company', companyName: 'Muster AG',
          street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz',
        }));
      }
      return;
    }
    await prisma.timeEntry.deleteMany();
    await prisma.project.deleteMany();
    await prisma.customer.deleteMany();
    await prisma.user.deleteMany();
    await prisma.user.createMany({
      data: [1, 2].map((id) => ({ id, username: `test-${id}`, passwordHash: 'test-hash' })),
    });
    await prisma.customer.createMany({
      data: [1, 2].map((id) => ({
        id, userId: id, type: 'company', companyName: 'Muster AG',
        street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz',
      })),
    });
  });

  afterAll(async () => {
    if (repositories) await repositories.close();
    if (db) await db.remove();
  });

  it('AK-13.2 / AK-13.3 / A-18 / NFR-06: liefert konsistente Budgets und erlaubt Zeiten über Budget', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const empty = await repositories.projects.add(projectFor(1));
    const foreign = await repositories.projects.add(projectFor(2));
    const clock = new FixedClock('2026-12-02T06:00:59Z');
    const overview = new ProjectOverviewService({
      projects: repositories.projects, timeEntries: repositories.timeEntries, clock,
    });
    await repositories.timeEntries.add(new TimeEntry({
      userId: 1, projectId: project.id, description: 'Arbeit',
      range: new TimeRange(dateTime('2026-12-01T00:00Z'), dateTime('2026-12-02T00:00Z')),
    }));
    await repositories.timeEntries.add(TimeEntry.start(1, project, 'Fortsetzung', dateTime('2026-12-02T00:00Z')));
    await repositories.timeEntries.add(TimeEntry.start(2, foreign, 'Andere Arbeit', dateTime('2026-12-01T00:00Z')));
    const rows = await overview.list(1);
    expect(rows).toHaveLength(2);
    expect(rows.find((row) => row.project.id === project.id).budget)
      .toMatchObject({ actualMinutes: 1800, budgetPercent: 75, isOverBudget: false });
    expect(rows.find((row) => row.project.id === empty.id).budget)
      .toMatchObject({ actualMinutes: 0, budgetPercent: 0 });
    clock.setTo('2026-12-02T18:00Z');
    expect((await overview.list(1)).find((row) => row.project.id === project.id).budget)
      .toMatchObject({ actualMinutes: 2520, budgetPercent: 105, isOverBudget: true });
    const { entry: next } = await repositories.timeEntries.add(TimeEntry.start(1, project, 'Weitere Arbeit', clock.now()));
    expect(next.isOpen()).toBe(true);
    expect((await overview.list(1)).find((row) => row.project.id === project.id).budget.actualMinutes).toBe(2520);
    next.stop(dateTime('2026-12-02T18:01Z'));
    await repositories.timeEntries.update(next);
    await repositories.projects.close(project);
    const closed = (await overview.list(1)).find((row) => row.project.id === project.id);
    expect(closed.project.isClosed()).toBe(true);
    expect(closed.budget.actualMinutes).toBe(2521);
    expect((await overview.list(1, { activeOnly: true })).map((row) => row.project.id)).toEqual([empty.id]);
    expect((await overview.list(2)).map((row) => row.project.id)).toEqual([foreign.id]);
    expect(await overview.list(3)).toEqual([]);
  });

  it('#78 / NFR-06: mappt Zeiteinträge und begrenzt Lesen und Bearbeiten auf ihren Besitzer', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const { entry, previousEntry } = await repositories.timeEntries.add(
      TimeEntry.start(1, project, 'Arbeit', time('08:00')),
    );
    expect(previousEntry).toBeNull();
    expect((await repositories.timeEntries.findById(1, entry.id)).range.start).toEqual(time('08:00'));
    expect(await repositories.timeEntries.findById(2, entry.id)).toBeNull();
    expect(await repositories.timeEntries.list(2)).toEqual([]);
    expect(await repositories.timeEntries.remove(2, entry.id)).toBe(false);

    const otherProject = await repositories.projects.add(projectFor(2));
    await expect(repositories.timeEntries.add(new TimeEntry({
      userId: 2, projectId: project.id, description: 'Arbeit', range: new TimeRange(time('08:00')),
    }))).rejects.toThrow(NotFoundError);
    await expect(repositories.timeEntries.update(new TimeEntry({
      id: entry.id, userId: 2, projectId: otherProject.id, description: 'Fremder Zugriff',
      range: new TimeRange(time('08:00'), time('09:00')),
    }))).rejects.toThrow(NotFoundError);

    expect(await repositories.timeEntries.hasOpenEntry(1, project.id)).toBe(true);
    entry.stop(time('09:00'));
    expect((await repositories.timeEntries.update(entry)).range.durationMinutes()).toBe(60);
    expect(await repositories.timeEntries.hasOpenEntry(1, project.id)).toBe(false);
  });

  it('#78 / FR-20 / AK-14.2: stoppt die bisherige Zeit beim Start einer weiteren Zeit am selben Tag', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const another = await repositories.projects.add(projectFor(1));
    const { entry } = await repositories.timeEntries.add(TimeEntry.start(1, project, 'Arbeit', time('09:00')));
    const { entry: next, previousEntry } = await repositories.timeEntries.add(
      TimeEntry.start(1, another, 'Neue Arbeit', time('09:10')),
    );
    const stopped = await repositories.timeEntries.findById(1, entry.id);
    expect(stopped.range.end).toEqual(time('09:10'));
    expect(next.isOpen()).toBe(true);
    expect(previousEntry.action).toBe('stopped');
    expect(previousEntry.entry.id).toBe(entry.id);
    expect(previousEntry.entry.range.end).toEqual(time('09:10'));
    expect(await repositories.timeEntries.hasOpenEntry(1, project.id)).toBe(false);
    expect(await repositories.timeEntries.hasOpenEntry(1, another.id)).toBe(true);
  });

  it('#78 / FR-20: behält auch bei gleichzeitigen Starts nur eine offene Zeit', async () => {
    const projects = await Promise.all([
      repositories.projects.add(projectFor(1)),
      repositories.projects.add(projectFor(1)),
    ]);

    await Promise.all(projects.map((project, index) => repositories.timeEntries.add(
      TimeEntry.start(1, project, `Arbeit ${index}`, time(index === 0 ? '09:00' : '09:10')),
    )));

    const entries = await repositories.timeEntries.list(1);
    expect(entries.filter((entry) => entry.isOpen())).toHaveLength(1);
    expect(entries.filter((entry) => !entry.isOpen())).toHaveLength(1);
  });

  it('#78 / FR-19 / AK-14.5: verwirft die bisherige Zeit, wenn sie unter einer Minute dauerte', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const another = await repositories.projects.add(projectFor(1));
    const { entry } = await repositories.timeEntries.add(TimeEntry.start(1, project, 'Arbeit', time('09:00')));

    const { entry: next, previousEntry } = await repositories.timeEntries.add(
      TimeEntry.start(1, another, 'Neue Arbeit', time('09:00')),
    );

    expect(await repositories.timeEntries.findById(1, entry.id)).toBeNull();
    expect(previousEntry.action).toBe('discarded');
    expect(previousEntry.entry.id).toBe(entry.id);
    expect(previousEntry.entry.description).toBe('Arbeit');
    expect(next.isOpen()).toBe(true);
    expect(await repositories.timeEntries.hasOpenEntry(1, another.id)).toBe(true);
  });

  it('#78 / FR-20: verhindert, dass eine Änderung eine zweite offene Zeit erzeugt', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const another = await repositories.projects.add(projectFor(1));
    const { entry: first } = await repositories.timeEntries.add(
      TimeEntry.start(1, project, 'Erste Zeit', time('09:00')),
    );
    await repositories.timeEntries.add(TimeEntry.start(1, another, 'Zweite Zeit', time('09:10')));

    await expect(repositories.timeEntries.update(new TimeEntry({
      id: first.id, userId: 1, projectId: project.id, description: 'Erste Zeit',
      range: new TimeRange(time('09:00')),
    }))).rejects.toThrow(BusinessRuleError);
  });

  it('#78 / FR-21 / AK-14.3: lehnt einen Start ab, wenn die offene Zeit von einem früheren Tag stammt', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const another = await repositories.projects.add(projectFor(1));
    await repositories.timeEntries.add(TimeEntry.start(
      1, project, 'Arbeit', dateTime('2026-12-07T21:00:00Z'),
    ));

    await expect(repositories.timeEntries.add(TimeEntry.start(
      1, another, 'Neue Arbeit', time('09:10'),
    ))).rejects.toThrow('Bitte zuerst die offene Zeit vom 07.12.2026 abschliessen');
    expect(await repositories.timeEntries.hasOpenEntry(1, project.id)).toBe(true);
    expect(await repositories.timeEntries.hasOpenEntry(1, another.id)).toBe(false);
  });

  it('#78 / FR-16: Änderungen an Zeiteinträgen abgeschlossener Projekte werden abgelehnt', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const range = new TimeRange(time('09:00'), time('09:30'));
    const { entry } = await repositories.timeEntries.add(new TimeEntry({
      userId: 1, projectId: project.id, description: 'Arbeit', range,
    }));
    project.close();
    await repositories.projects.close(project);
    const moved = new TimeEntry({
      id: entry.id, userId: 1, projectId: (await repositories.projects.add(projectFor(1))).id,
      description: 'Geändert', range,
    });

    await expect(repositories.timeEntries.update(moved)).rejects.toThrow(BusinessRuleError);
    await expect(repositories.timeEntries.remove(1, entry.id)).rejects.toThrow(BusinessRuleError);
  });

  it('#78 / AK-17.2: ändert Projekt und Beschreibung gemeinsam', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const otherProject = await repositories.projects.add(projectFor(1));
    const { entry } = await repositories.timeEntries.add(new TimeEntry({
      userId: 1, projectId: project.id, description: 'Alt', range: new TimeRange(time('09:00'), time('09:30')),
    }));
    const updated = await repositories.timeEntries.update(new TimeEntry({
      id: entry.id, userId: 1, projectId: otherProject.id, description: 'Neu',
      range: new TimeRange(time('09:00'), time('09:30')),
    }));

    expect(updated.projectId).toBe(otherProject.id);
    expect(updated.description).toBe('Neu');
  });

  it('#78 / FR-16: verhindert das Verschieben einer Zeit aus einem abgeschlossenen Projekt', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const otherProject = await repositories.projects.add(projectFor(1));
    const { entry } = await repositories.timeEntries.add(new TimeEntry({
      userId: 1, projectId: project.id, description: 'Arbeit', range: new TimeRange(time('09:00'), time('09:30')),
    }));
    project.close();
    await repositories.projects.close(project);

    await expect(repositories.timeEntries.update(new TimeEntry({
      id: entry.id, userId: 1, projectId: otherProject.id, description: 'Arbeit', range: entry.range,
    }))).rejects.toThrow(BusinessRuleError);
  });

  it('#78 / FR-16: verhindert das Verschieben auf ein abgeschlossenes Projekt', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const closedProject = await repositories.projects.add(projectFor(1));
    const { entry } = await repositories.timeEntries.add(new TimeEntry({
      userId: 1, projectId: project.id, description: 'Arbeit', range: new TimeRange(time('09:00'), time('09:30')),
    }));
    closedProject.close();
    await repositories.projects.close(closedProject);

    await expect(repositories.timeEntries.update(new TimeEntry({
      id: entry.id, userId: 1, projectId: closedProject.id, description: 'Arbeit', range: entry.range,
    }))).rejects.toThrow(BusinessRuleError);
  });

  /** Legt einen abgeschlossenen Eintrag in Schweizer Winterzeit an. */
  async function addClosed(userId, project, start, end) {
    const { entry } = await repositories.timeEntries.add(new TimeEntry({
      userId, projectId: project.id, description: 'Arbeit',
      range: new TimeRange(dateTime(`${start}+01:00`), dateTime(`${end}+01:00`)),
    }));
    return entry;
  }

  it('#75 / AK-23.1: liefert die Einträge mit Beginn im Zeitraum, sortiert nach Beginn', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const afternoon = await addClosed(1, project, '2026-11-23T13:00', '2026-11-23T15:15');
    const morning = await addClosed(1, project, '2026-11-23T08:00', '2026-11-23T09:30');
    await addClosed(1, project, '2026-11-22T08:00', '2026-11-22T09:00');
    await addClosed(1, project, '2026-11-24T00:00', '2026-11-24T01:00');

    const entries = await repositories.timeEntries.listStartingBetweenOrOpen(
      1, dateTime('2026-11-23T00:00+01:00'), dateTime('2026-11-24T00:00+01:00'),
    );

    expect(entries.map((entry) => entry.id)).toEqual([morning.id, afternoon.id]);
    expect(entries[0].range.end).toEqual(dateTime('2026-11-23T09:30+01:00'));
  });

  it('#76 / A-18: liefert die Einträge im Zeitraum und die offene Zeit von vorher, sortiert nach Beginn', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const { entry: open } = await repositories.timeEntries.add(
      TimeEntry.start(1, project, 'Vergessen', dateTime('2026-11-20T17:00+01:00')),
    );
    const inside = await addClosed(1, project, '2026-11-23T08:00', '2026-11-23T09:30');
    await addClosed(1, project, '2026-11-22T08:00', '2026-11-22T09:00');
    await addClosed(1, project, '2026-11-24T00:00', '2026-11-24T01:00');

    const entries = await repositories.timeEntries.listStartingBetweenOrOpen(
      1, dateTime('2026-11-23T00:00+01:00'), dateTime('2026-11-24T00:00+01:00'),
    );

    expect(entries.map((entry) => entry.id)).toEqual([open.id, inside.id]);
  });

  it('#76 / A-18: liefert eine offene Zeit im Zeitraum nur einmal', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const { entry: open } = await repositories.timeEntries.add(
      TimeEntry.start(1, project, 'Arbeit', dateTime('2026-11-23T08:00+01:00')),
    );

    const entries = await repositories.timeEntries.listStartingBetweenOrOpen(
      1, dateTime('2026-11-23T00:00+01:00'), dateTime('2026-11-24T00:00+01:00'),
    );

    expect(entries.map((entry) => entry.id)).toEqual([open.id]);
  });

  it('#75 / #76 / FR-01 / NFR-06: liefert im Zeitraum weder Einträge noch die offene Zeit eines anderen Benutzers', async () => {
    const project = await repositories.projects.add(projectFor(2));
    await addClosed(2, project, '2026-11-23T08:00', '2026-11-23T09:30');
    await repositories.timeEntries.add(
      TimeEntry.start(2, project, 'Fremd', dateTime('2026-11-23T10:00+01:00')),
    );

    const entries = await repositories.timeEntries.listStartingBetweenOrOpen(
      1, dateTime('2026-11-23T00:00+01:00'), dateTime('2026-11-24T00:00+01:00'),
    );

    expect(entries).toEqual([]);
  });

  it('#75 / AK-19.1: findet die offene Zeit des Benutzers', async () => {
    const project = await repositories.projects.add(projectFor(1));
    await addClosed(1, project, '2026-11-22T08:00', '2026-11-22T09:00');
    const { entry: open } = await repositories.timeEntries.add(
      TimeEntry.start(1, project, 'Vergessen', dateTime('2026-11-22T17:00+01:00')),
    );

    const found = await repositories.timeEntries.findOpen(1);

    expect(found.id).toBe(open.id);
    expect(found.isOpen()).toBe(true);
    expect(found.range.start).toEqual(dateTime('2026-11-22T17:00+01:00'));
  });

  it('#75 / AK-19.3 / NFR-06: liefert null ohne offene Zeit und nie die offene Zeit eines anderen Benutzers', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const otherProject = await repositories.projects.add(projectFor(2));
    const { entry } = await repositories.timeEntries.add(
      TimeEntry.start(1, project, 'Arbeit', dateTime('2026-11-22T17:00+01:00')),
    );
    await repositories.timeEntries.add(
      TimeEntry.start(2, otherProject, 'Fremd', dateTime('2026-11-22T17:00+01:00')),
    );

    entry.stop(dateTime('2026-11-22T18:00+01:00'));
    await repositories.timeEntries.update(entry);

    expect(await repositories.timeEntries.findOpen(1)).toBeNull();
  });

  it('#61 / AK-15.1: stoppt die laufende Zeit und speichert das Ende auf die Minute', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const { entry } = await repositories.timeEntries.add(TimeEntry.start(1, project, 'Analyse', time('08:00')));

    const stopped = await repositories.timeEntries.stopOpen(1, dateTime('2026-12-08T09:30:59Z'));

    expect(stopped.action).toBe('stopped');
    expect(stopped.entry.id).toBe(entry.id);
    const stored = await repositories.timeEntries.findById(1, entry.id);
    expect(stored.range.end).toEqual(time('09:30'));
    expect(stored.range.durationMinutes()).toBe(90);
    expect(await repositories.timeEntries.findOpen(1)).toBeNull();
  });

  it('#61 / AK-15.2 / FR-19: löscht die laufende Zeit, wenn sie unter einer Minute dauerte', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const { entry } = await repositories.timeEntries.add(
      TimeEntry.start(1, project, 'Analyse', dateTime('2026-12-08T08:00:40Z')),
    );

    const discarded = await repositories.timeEntries.stopOpen(1, dateTime('2026-12-08T08:00:59Z'));

    expect(discarded.action).toBe('discarded');
    expect(discarded.entry.id).toBe(entry.id);
    expect(await repositories.timeEntries.list(1)).toEqual([]);
  });

  it('#61 / AK-15.3 / NFR-06: liefert null ohne laufende Zeit und lässt die Zeit eines anderen Benutzers laufen', async () => {
    const otherProject = await repositories.projects.add(projectFor(2));
    const { entry: foreign } = await repositories.timeEntries.add(
      TimeEntry.start(2, otherProject, 'Fremd', time('08:00')),
    );

    expect(await repositories.timeEntries.stopOpen(1, time('09:00'))).toBeNull();
    expect((await repositories.timeEntries.findOpen(2)).id).toBe(foreign.id);
  });

  it('#61 / US-15: stoppt bei zwei gleichzeitigen Klicks nur einmal', async () => {
    const project = await repositories.projects.add(projectFor(1));
    await repositories.timeEntries.add(TimeEntry.start(1, project, 'Analyse', time('08:00')));

    const results = await Promise.all([
      repositories.timeEntries.stopOpen(1, time('09:00')),
      repositories.timeEntries.stopOpen(1, time('09:01')),
    ]);

    expect(results.filter((result) => result !== null)).toHaveLength(1);
  });

  it('#61 / FR-23: lässt eine Zeit über 24 Stunden unverändert laufen', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const { entry } = await repositories.timeEntries.add(TimeEntry.start(1, project, 'Vergessen', time('08:00')));

    await expect(repositories.timeEntries.stopOpen(1, dateTime('2026-12-09T08:01:00Z')))
      .rejects.toThrow('Ein Eintrag darf höchstens 24 Stunden dauern');
    expect((await repositories.timeEntries.findOpen(1)).id).toBe(entry.id);
  });

  it('#61 / A-24: lehnt den Start vor einem geplanten Eintrag ab und lässt die laufende Zeit unverändert', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const { entry: running } = await repositories.timeEntries.add(TimeEntry.start(1, project, 'Analyse', time('08:00')));
    await addClosed(1, project, '2026-12-08T14:00', '2026-12-08T15:00');

    await expect(repositories.timeEntries.add(TimeEntry.start(1, project, 'Neu', time('12:30'))))
      .rejects.toThrow('Ein anderer Eintrag endet erst am 08.12.2026 um 15:00.');

    expect(await repositories.timeEntries.list(1)).toHaveLength(2);
    expect((await repositories.timeEntries.findOpen(1)).id).toBe(running.id);
  });

  it('#61 / A-24 / FR-28 / NFR-06: startet ab dem Ende des Eintrags und beachtet nur eigene Einträge', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const otherProject = await repositories.projects.add(projectFor(2));
    await addClosed(1, project, '2026-12-08T14:00', '2026-12-08T15:00');
    await addClosed(2, otherProject, '2026-12-08T14:00', '2026-12-08T18:00');

    const { entry } = await repositories.timeEntries.add(TimeEntry.start(1, project, 'Neu', time('14:00')));

    expect(entry.isOpen()).toBe(true);
  });

  it('#61 / A-24: beachtet beim Erfassen mit Ende keine späteren Einträge', async () => {
    const project = await repositories.projects.add(projectFor(1));
    await addClosed(1, project, '2026-12-08T14:00', '2026-12-08T15:00');

    const earlier = await addClosed(1, project, '2026-12-08T08:00', '2026-12-08T09:00');

    expect(earlier.id).not.toBeNull();
  });
});
