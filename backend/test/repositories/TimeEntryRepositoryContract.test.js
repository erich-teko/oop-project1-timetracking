import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { PrismaRepositories } from '../../src/repositories/prisma/PrismaRepositories.js';
import { createPrismaClient } from '../../src/repositories/prisma/createPrismaClient.js';
import { createTestDatabase } from '../support/createTestDatabase.js';
import { Project, PROJECT_STATUS } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../src/domain/timeEntries/TimeRange.js';
import { InMemoryTimeEntryRepository } from '../../src/repositories/timeEntries/InMemoryTimeEntryRepository.js';
import { BusinessRuleError } from '../../src/domain/errors/BusinessRuleError.js';
import { NotFoundError } from '../../src/domain/errors/NotFoundError.js';

const projectFor = (userId) => new Project({ userId, customerId: 1, name: 'Website', targetHours: 40 });
const time = (value) => new Date(`2026-12-08T${value}:00Z`);

describe.each(['InMemory', 'Prisma'])('Repository-Vertrag mit %s (#78)', (backend) => {
  let db;
  let prisma;
  let repositories;

  beforeAll(async () => {
    if (backend === 'InMemory') {
      repositories = new InMemoryRepositories();
      return;
    }
    db = await createTestDatabase();
    prisma = createPrismaClient(db);
    repositories = new PrismaRepositories({ prisma });
    await prisma.user.createMany({
      data: [1, 2].map((id) => ({ id, username: `test-${id}`, passwordHash: 'test-hash' })),
    });
  });

  afterAll(async () => {
    if (repositories) await repositories.close();
    if (db) await db.remove();
  });

  it('#78 / NFR-06: mappt Zeiteinträge und begrenzt Lesen und Bearbeiten auf ihren Besitzer', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const entry = await repositories.timeEntries.add(TimeEntry.start(1, project, 'Arbeit', time('08:00')));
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

  it('#78 / FR-20: pro Benutzer darf nur ein Zeiteintrag offen sein', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const another = await repositories.projects.add(projectFor(1));
    const entry = await repositories.timeEntries.add(TimeEntry.start(1, project, 'Arbeit', time('09:00')));
    await expect(repositories.timeEntries.add(TimeEntry.start(1, another, 'Arbeit', time('09:10')))).rejects.toThrow(BusinessRuleError);

    entry.stop(time('09:11'));
    await repositories.timeEntries.update(entry);
  });

  it('#78 / FR-16: Änderungen an Zeiteinträgen abgeschlossener Projekte werden abgelehnt', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const range = new TimeRange(time('09:00'), time('09:30'));
    const entry = await repositories.timeEntries.add(new TimeEntry({
      userId: 1, projectId: project.id, description: 'Arbeit', range,
    }));

    if (backend === 'InMemory') {
      let currentProject = project;
      const entries = new InMemoryTimeEntryRepository({ findProject: () => currentProject });
      const saved = await entries.add(new TimeEntry({ userId: 1, projectId: 1, description: 'Arbeit', range }));
      currentProject = { ...project, status: PROJECT_STATUS.CLOSED, isClosed: () => true };
      await expect(entries.update(saved)).rejects.toThrow(BusinessRuleError);
      await expect(entries.remove(1, saved.id)).rejects.toThrow(BusinessRuleError);
      return;
    }

    await prisma.project.update({ where: { id: project.id }, data: { status: PROJECT_STATUS.CLOSED } });
    await expect(repositories.timeEntries.update(entry)).rejects.toThrow(BusinessRuleError);
    await expect(repositories.timeEntries.remove(1, entry.id)).rejects.toThrow(BusinessRuleError);
  });
});
