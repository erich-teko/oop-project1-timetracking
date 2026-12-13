import { BusinessRuleError } from '../../../domain/errors/BusinessRuleError.js';
import { NotFoundError } from '../../../domain/errors/NotFoundError.js';
import { PROJECT_STATUS } from '../../../domain/projects/Project.js';

export class PrismaTimeEntryRepository {
  #prisma;
  #mapper;

  constructor({ prisma, mapper }) {
    this.#prisma = prisma;
    this.#mapper = mapper;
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
      await requireActiveProject(db, entry.userId, entry.projectId);
      if (entry.isOpen() && await db.timeEntry.count({ where: { userId: entry.userId, end: null } })) {
        throw new BusinessRuleError('Bitte zuerst die laufende Zeit stoppen');
      }
      return db.timeEntry.create({ data });
    });
    return this.#mapper.toDomain(row);
  }

  async update(entry) {
    const { description, start, end } = this.#mapper.toPersistence(entry);
    const row = await this.#prisma.$transaction(async (db) => {
      await requireActiveProject(db, entry.userId, entry.projectId);
      const where = { id: entry.id, userId: entry.userId, projectId: entry.projectId };
      if (entry.isOpen() && await db.timeEntry.count({
        where: { id: { not: entry.id }, userId: entry.userId, end: null },
      })) throw new BusinessRuleError('Bitte zuerst die laufende Zeit stoppen');
      const changed = await db.timeEntry.updateMany({ where, data: { description, start, end } });
      if (!changed.count) throw new NotFoundError('Zeiteintrag nicht gefunden.');
      return db.timeEntry.findFirstOrThrow({ where });
    });
    return this.#mapper.toDomain(row);
  }

  async remove(userId, id) {
    return this.#prisma.$transaction(async (db) => {
      const current = await db.timeEntry.findFirst({ where: { id, userId } });
      if (!current) return false;
      await requireActiveProject(db, userId, current.projectId);
      return (await db.timeEntry.deleteMany({ where: { id, userId } })).count > 0;
    });
  }
}

async function requireActiveProject(db, userId, id) {
  const project = await db.project.findFirst({ where: { id, userId }, select: { status: true } });
  if (!project) throw new NotFoundError('Projekt nicht gefunden.');
  if (project.status === PROJECT_STATUS.CLOSED) {
    throw new BusinessRuleError('Zeiten eines abgeschlossenen Projekts lassen sich nicht verändern.');
  }
}
