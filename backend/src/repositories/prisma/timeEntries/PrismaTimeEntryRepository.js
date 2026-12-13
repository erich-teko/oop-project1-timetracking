import { NotFoundError } from '../../../domain/errors/NotFoundError.js';
import { TimeEntry } from '../../../domain/timeEntries/TimeEntry.js';

export class PrismaTimeEntryRepository {
  #prisma;
  #mapper;
  #projectMapper;

  constructor({ prisma, mapper, projectMapper }) {
    this.#prisma = prisma;
    this.#mapper = mapper;
    this.#projectMapper = projectMapper;
  }

  async findById(userId, id) {
    const row = await this.#prisma.timeEntry.findFirst({ where: { id, userId } });
    return row ? this.#mapper.toDomain(row) : null;
  }

  async list(userId) {
    const rows = await this.#prisma.timeEntry.findMany({
      where: { userId }, orderBy: [{ start: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => this.#mapper.toDomain(row));
  }

  async hasOpenEntry(userId, projectId) {
    return (await this.#prisma.timeEntry.count({ where: { userId, projectId, end: null } })) > 0;
  }

  async add(entry) {
    const data = this.#mapper.toPersistence(entry);
    const row = await this.#prisma.$transaction(async (db) => {
      await requireActiveProject(db, entry.userId, entry.projectId, this.#projectMapper);
      if (entry.isOpen()) await stopExistingOpenEntry(db, entry, this.#mapper, this.#projectMapper);
      return db.timeEntry.create({ data });
    });
    return this.#mapper.toDomain(row);
  }

  async update(entry) {
    const { projectId, description, start, end } = this.#mapper.toPersistence(entry);
    const row = await this.#prisma.$transaction(async (db) => {
      const where = { id: entry.id, userId: entry.userId };
      const current = await db.timeEntry.findFirst({ where });
      if (!current) throw new NotFoundError('Zeiteintrag nicht gefunden.');
      await requireActiveProject(db, entry.userId, current.projectId, this.#projectMapper);
      await requireActiveProject(db, entry.userId, entry.projectId, this.#projectMapper);
      const hasOtherOpenEntry = entry.isOpen() && await db.timeEntry.count({
        where: { id: { not: entry.id }, userId: entry.userId, end: null },
      });
      TimeEntry.assertNoOtherOpenEntry(entry, Boolean(hasOtherOpenEntry));
      const changed = await db.timeEntry.updateMany({ where, data: { projectId, description, start, end } });
      if (!changed.count) throw new NotFoundError('Zeiteintrag nicht gefunden.');
      return db.timeEntry.findFirstOrThrow({ where });
    });
    return this.#mapper.toDomain(row);
  }

  async remove(userId, id) {
    return this.#prisma.$transaction(async (db) => {
      const current = await db.timeEntry.findFirst({ where: { id, userId } });
      if (!current) return false;
      await requireActiveProject(db, userId, current.projectId, this.#projectMapper);
      return (await db.timeEntry.deleteMany({ where: { id, userId } })).count > 0;
    });
  }
}

async function requireActiveProject(db, userId, id, projectMapper) {
  const row = await db.project.findFirst({ where: { id, userId } });
  if (!row) throw new NotFoundError('Projekt nicht gefunden.');
  const project = projectMapper.toDomain(row);
  project.assertCanChangeTimeEntries();
}

async function stopExistingOpenEntry(db, entry, entryMapper, projectMapper) {
  const row = await db.timeEntry.findFirst({ where: { userId: entry.userId, end: null } });
  if (!row) return;
  await requireActiveProject(db, row.userId, row.projectId, projectMapper);
  const current = entryMapper.toDomain(row);
  const shouldSave = current.stopForNewEntry(entry);
  if (shouldSave) {
    await db.timeEntry.update({ where: { id: current.id }, data: { end: current.range.end } });
    return;
  }
  await db.timeEntry.delete({ where: { id: current.id } });
}
