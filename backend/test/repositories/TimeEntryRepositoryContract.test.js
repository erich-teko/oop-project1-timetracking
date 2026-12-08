import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { PrismaRepositories } from '../../src/repositories/prisma/PrismaRepositories.js';
import { createPrismaClient } from '../../src/repositories/prisma/createPrismaClient.js';
import { createTestDatabase } from '../support/createTestDatabase.js';
import { Project } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../src/domain/timeEntries/TimeRange.js';
import { BusinessRuleError } from '../../src/domain/errors/BusinessRuleError.js';
import { NotFoundError } from '../../src/domain/errors/NotFoundError.js';

const projectFor = (userId) => new Project({ userId, customerId: 1, name: 'Website', targetHours: 40 });
const time = (value) => new Date(`2026-12-08T${value}:00Z`);

describe.each(['InMemory', 'Prisma'])('Repository-Vertrag mit %s (#60, #78)', (backend) => {
  let db;
  let repositories;

  beforeAll(async () => {
    if (backend === 'InMemory') {
      repositories = new InMemoryRepositories();
      return;
    }
    db = await createTestDatabase();
    const prisma = createPrismaClient(db);
    repositories = new PrismaRepositories({ prisma });
    await prisma.user.createMany({
      data: [1, 2].map((id) => ({ id, username: `test-${id}`, passwordHash: 'test-hash' })),
    });
  });

  afterAll(async () => {
    if (repositories) await repositories.close();
    if (db) await db.remove();
  });

  it('NFR-06: mappt Zeiteinträge und begrenzt Lesen und Bearbeiten auf ihren Besitzer', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const entry = await repositories.timeEntries.add(TimeEntry.start(1, project, 'Arbeit', time('08:00')));
    expect((await repositories.timeEntries.findById(1, entry.id)).range.start).toEqual(time('08:00'));
    expect(await repositories.timeEntries.findById(2, entry.id)).toBeNull();
    expect(await repositories.timeEntries.list(2)).toEqual([]);
    expect(await repositories.timeEntries.remove(2, entry.id)).toBe(false);

    await expect(repositories.timeEntries.add(new TimeEntry({
      userId: 2, projectId: project.id, description: 'Arbeit', range: new TimeRange(time('08:00')),
    }))).rejects.toThrow(NotFoundError);

    expect(await repositories.timeEntries.hasOpenEntry(1, project.id)).toBe(true);
    entry.stop(time('09:00'));
    expect((await repositories.timeEntries.update(entry)).range.durationMinutes()).toBe(60);
    expect(await repositories.timeEntries.hasOpenEntry(1, project.id)).toBe(false);
  });

  it('FR-20 / AK-12.2 / FR-16: nur eine offene Zeit, Abschluss blockiert bei offener Zeit, danach schreibgeschützt', async () => {
    const project = await repositories.projects.add(projectFor(1));
    const another = await repositories.projects.add(projectFor(1));
    const entry = await repositories.timeEntries.add(TimeEntry.start(1, project, 'Arbeit', time('09:00')));
    await expect(repositories.timeEntries.add(TimeEntry.start(1, another, 'Arbeit', time('09:10')))).rejects.toThrow(BusinessRuleError);

    project.close({ hasOpenEntry: false });
    await expect(repositories.projects.close(project)).rejects.toThrow('Bitte zuerst die laufende Zeit stoppen');
    entry.stop(time('09:11'));
    await repositories.timeEntries.update(entry);
    await repositories.projects.close(project);
    expect((await repositories.projects.findById(1, project.id)).isClosed()).toBe(true);
    await expect(repositories.timeEntries.update(entry)).rejects.toThrow(BusinessRuleError);
    await expect(repositories.timeEntries.remove(1, entry.id)).rejects.toThrow(BusinessRuleError);
    await expect(repositories.timeEntries.add(new TimeEntry({
      userId: 1, projectId: project.id, description: 'Arbeit', range: new TimeRange(time('10:00')),
    }))).rejects.toThrow(BusinessRuleError);
  });
});
