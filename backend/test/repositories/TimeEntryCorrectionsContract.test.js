import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { PrismaRepositories } from '../../src/repositories/prisma/PrismaRepositories.js';
import { createPrismaClient } from '../../src/repositories/prisma/createPrismaClient.js';
import { createTestDatabase } from '../support/createTestDatabase.js';
import { createCustomer } from '../../src/domain/customer/customerTypes.js';
import { Project } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../src/domain/timeEntries/TimeRange.js';
import { CorrectionProposal } from '../../src/domain/overlaps/CorrectionProposal.js';
import { EntryChangeSet } from '../../src/domain/overlaps/EntryChangeSet.js';
import { BusinessRuleError } from '../../src/domain/errors/BusinessRuleError.js';
import { NotFoundError } from '../../src/domain/errors/NotFoundError.js';

/** Beispieldaten aus L2, US-20 und US-21: 23.11.2026, Europe/Zurich (UTC+1). */
const at = (value) => new Date(`2026-11-23T${value}:00+01:00`);
function range(from, to) {
  if (to === undefined) return new TimeRange(at(from));
  return new TimeRange(at(from), at(to));
}
const NOW = at('18:00');

const projectFor = (userId, name = 'Website') => new Project({ userId, customerId: userId, name, targetHours: 40 });
const times = (entry) => [entry.range.start, entry.range.end];

describe.each(['InMemory', 'Prisma'])('Repository-Vertrag Korrekturen mit %s (#62)', (backend) => {
  let db;
  let prisma;
  let repositories;
  let website;

  beforeAll(async () => {
    if (backend === 'InMemory') return;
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
    } else {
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
    }
    website = await repositories.projects.add(projectFor(1));
  });

  afterAll(async () => {
    if (repositories) await repositories.close();
    if (db) await db.remove();
  });

  async function store(from, to, { userId = 1, project = website, description = 'Umsetzung' } = {}) {
    const entry = new TimeEntry({ userId, projectId: project.id, description, range: range(from, to) });
    return (await repositories.timeEntries.add(entry)).entry;
  }

  const edited = (fields = {}) => new TimeEntry({
    userId: 1, projectId: website.id, description: 'Besprechung', range: range('09:00', '10:00'), ...fields,
  });

  /** Plan wie im Service: Vorschlag aus dem aktuellen Stand, ohne Rückfrage übernommen. */
  const confirmAll = (editedEntry) => ({ entries, closedProjectIds }) =>
    CorrectionProposal.create({ edited: editedEntry, others: entries, now: NOW, closedProjectIds }).toChangeSet();

  const listTimes = async (userId = 1) => (await repositories.timeEntries.list(userId)).map(times);

  it('AK-21.1 / FR-33: speichert die bearbeitete Zeit und beide Kürzungen zusammen', async () => {
    await store('08:00', '09:30');
    await store('09:45', '10:30');

    const saved = await repositories.timeEntries.applyChanges(1, confirmAll(edited()));

    expect(saved.id).toEqual(expect.any(Number));
    expect(times(saved)).toEqual([at('09:00'), at('10:00')]);
    expect(await listTimes()).toEqual([
      [at('08:00'), at('09:00')], [at('09:00'), at('10:00')], [at('10:00'), at('10:30')],
    ]);
  });

  it('AK-20.2 / AK-20.5: löscht einen Eintrag in der bearbeiteten Zeit und behält berührende', async () => {
    await store('08:00', '09:00');
    await store('09:15', '09:45');
    await store('10:00', '11:00');

    await repositories.timeEntries.applyChanges(1, confirmAll(edited()));

    expect(await listTimes()).toEqual([
      [at('08:00'), at('09:00')], [at('09:00'), at('10:00')], [at('10:00'), at('11:00')],
    ]);
  });

  it('AK-21.5: teilt 08:00–12:00 und legt den zweiten Teil mit Projekt und Beschreibung neu an', async () => {
    const long = await store('08:00', '12:00', { description: 'Umsetzung' });

    await repositories.timeEntries.applyChanges(1, confirmAll(edited()));

    const entries = await repositories.timeEntries.list(1);
    expect(entries.map(times)).toEqual([
      [at('08:00'), at('09:00')], [at('09:00'), at('10:00')], [at('10:00'), at('12:00')],
    ]);
    expect(entries[0].id).toBe(long.id);
    expect(entries.map((entry) => [entry.projectId, entry.description])).toEqual([
      [website.id, 'Umsetzung'], [website.id, 'Besprechung'], [website.id, 'Umsetzung'],
    ]);
  });

  it('US-17: ändert einen bestehenden Eintrag als bearbeitete Zeit', async () => {
    const stored = await store('13:00', '15:00');
    const changed = stored.copyWithRange(range('13:00', '15:30'));

    const saved = await repositories.timeEntries.applyChanges(1, confirmAll(changed));

    expect(saved.id).toBe(stored.id);
    expect(await listTimes()).toEqual([[at('13:00'), at('15:30')]]);
  });

  it('AK-20.9 / FR-30 / FR-34: der Plan sieht alle eigenen Einträge und die abgeschlossenen Projekte', async () => {
    const closed = await repositories.projects.add(projectFor(1, 'Altprojekt'));
    const own = await store('07:00', '08:00', { project: closed });
    await repositories.projects.close(closed);
    const foreignProject = await repositories.projects.add(projectFor(2));
    await store('08:00', '09:30', { userId: 2, project: foreignProject });
    let seen;

    await repositories.timeEntries.applyChanges(1, (state) => {
      seen = state;
      return new EntryChangeSet(edited());
    });

    expect(seen.entries.map((entry) => entry.id)).toEqual([own.id]);
    expect(seen.closedProjectIds).toEqual([closed.id]);
  });

  it('AK-21.3 / FR-33: speichert nichts, wenn ein Teil scheitert', async () => {
    await store('08:00', '09:30');
    await store('09:45', '10:30');
    const closed = await repositories.projects.add(projectFor(1, 'Altprojekt'));
    await repositories.projects.close(closed);
    const before = await listTimes();

    const onClosedProject = edited({ projectId: closed.id });
    await expect(repositories.timeEntries.applyChanges(1, confirmAll(onClosedProject))).rejects.toThrow(BusinessRuleError);

    expect(await listTimes()).toEqual(before);
  });

  it('AK-21.2 / AK-22.2: speichert nichts, wenn der Plan ablehnt', async () => {
    await store('08:00', '09:30');
    const before = await listTimes();
    const refuse = () => { throw new BusinessRuleError('Abgelehnt'); };

    await expect(repositories.timeEntries.applyChanges(1, refuse)).rejects.toThrow('Abgelehnt');

    expect(await listTimes()).toEqual(before);
  });

  it('AK-21.3 / FR-33: speichert nichts, wenn ein Eintrag inzwischen gelöscht wurde', async () => {
    const first = await store('08:00', '09:30');
    await store('09:45', '10:30');
    const plan = (state) => {
      const changes = new EntryChangeSet(edited());
      changes.update(state.entries[1].copyWithRange(range('10:00', '10:30')));
      changes.remove(state.entries[0]);
      changes.remove(state.entries[0]);
      return changes;
    };

    await expect(repositories.timeEntries.applyChanges(1, plan)).rejects.toThrow(NotFoundError);

    expect((await repositories.timeEntries.list(1)).map((entry) => entry.id)).toContain(first.id);
    expect(await listTimes()).toEqual([[at('08:00'), at('09:30')], [at('09:45'), at('10:30')]]);
  });

  it('NFR-06: ändert keine Einträge eines anderen Benutzers', async () => {
    const foreignProject = await repositories.projects.add(projectFor(2));
    const foreign = await store('08:00', '09:30', { userId: 2, project: foreignProject });
    const plan = () => {
      const changes = new EntryChangeSet(edited());
      changes.remove(foreign);
      return changes;
    };

    await expect(repositories.timeEntries.applyChanges(1, plan)).rejects.toThrow(NotFoundError);
    await expect(repositories.timeEntries.applyChanges(1, () => new EntryChangeSet(edited({ userId: 2 }))))
      .rejects.toThrow(NotFoundError);

    expect(await listTimes(2)).toEqual([[at('08:00'), at('09:30')]]);
    expect(await listTimes(1)).toEqual([]);
  });
});
