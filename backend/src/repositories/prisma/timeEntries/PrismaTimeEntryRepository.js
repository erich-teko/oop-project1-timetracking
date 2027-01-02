import { NotFoundError } from '../../../domain/errors/NotFoundError.js';
import { TimeEntry } from '../../../domain/timeEntries/TimeEntry.js';
import { PROJECT_STATUS } from '../../../domain/projects/Project.js';
import { TimeEntryRepository } from '../../TimeEntryRepository.js';

export class PrismaTimeEntryRepository extends TimeEntryRepository {
  #prisma;
  #mapper;
  #projectMapper;

  constructor({ prisma, mapper, projectMapper }) {
    super();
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

  /**
   * Einträge des Benutzers, die ab from und vor to beginnen, und dazu seine offene Zeit,
   * auch wenn sie vor from beginnt (US-23, US-24, A-18). Nach Beginn sortiert, jeder Eintrag nur einmal.
   * Eine einzige Abfrage, damit alle Einträge aus demselben Datenstand stammen.
   * @param {number} userId
   * @param {Date} from inklusive
   * @param {Date} to exklusive
   * @returns {Promise<TimeEntry[]>}
   */
  async listStartingBetweenOrOpen(userId, from, to) {
    const rows = await this.#prisma.timeEntry.findMany({
      where: { userId, OR: [{ start: { gte: from, lt: to } }, { end: null }] },
      orderBy: [{ start: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => this.#mapper.toDomain(row));
  }

  /**
   * Die offene Zeit des Benutzers (US-19). Es gibt höchstens eine (FR-20).
   * @param {number} userId
   * @returns {Promise<TimeEntry | null>}
   */
  async findOpen(userId) {
    const row = await this.#prisma.timeEntry.findFirst({
      where: { userId, end: null },
      orderBy: [{ start: 'asc' }, { id: 'asc' }],
    });
    if (row === null) {
      return null;
    }
    return this.#mapper.toDomain(row);
  }

  async hasOpenEntry(userId, projectId) {
    return (await this.#prisma.timeEntry.count({ where: { userId, projectId, end: null } })) > 0;
  }

  /**
   * @typedef {{ action: 'stopped' | 'discarded', entry: TimeEntry }} FinishedEntry
   *   gestoppte oder verworfene laufende Zeit (FR-19)
   */

  /**
   * Speichert einen neuen Eintrag. Eine offene Zeit beendet dabei die laufende (US-14, FR-20).
   * @param {TimeEntry} entry
   * @throws {import('../../../domain/errors/BusinessRuleError.js').BusinessRuleError} bei FR-16, FR-21 oder A-24
   * @returns {Promise<{ entry: TimeEntry, previousEntry: FinishedEntry | null }>}
   */
  async add(entry) {
    const data = this.#mapper.toPersistence(entry);
    const result = await this.#prisma.$transaction(async (db) => {
      await requireActiveProject(db, entry.userId, entry.projectId, this.#projectMapper);
      let previousEntry = null;
      if (entry.isOpen()) {
        entry.assertStartsAfterAll(await this.#listEndingAfter(db, entry.userId, entry.range.start));
        previousEntry = await this.#finishOpenEntry(db, entry.userId, (current) => current.stopForNewEntry(entry));
      }
      const row = await db.timeEntry.create({ data });
      return { row, previousEntry };
    });
    return {
      entry: this.#mapper.toDomain(result.row),
      previousEntry: result.previousEntry,
    };
  }

  /**
   * Stoppt die laufende Zeit des Benutzers. Unter einer Minute wird sie gelöscht (US-15, FR-19).
   * Suchen und Speichern laufen in einer Transaktion.
   * @param {number} userId
   * @param {Date} now aktuelle Zeit
   * @returns {Promise<FinishedEntry | null>} null, wenn keine Zeit läuft
   */
  async stopOpen(userId, now) {
    return this.#prisma.$transaction(
      (db) => this.#finishOpenEntry(db, userId, (current) => current.stopOrDiscard(now)),
    );
  }

  /** Lädt nur die Einträge, die für A-24 zählen. Die Regel selbst prüft TimeEntry. */
  async #listEndingAfter(db, userId, moment) {
    const rows = await db.timeEntry.findMany({
      where: { userId, end: { gt: moment } }, orderBy: [{ start: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => this.#mapper.toDomain(row));
  }

  /** @param {(current: TimeEntry) => boolean} finish beendet den Eintrag, false heisst verwerfen */
  async #finishOpenEntry(db, userId, finish) {
    const row = await db.timeEntry.findFirst({ where: { userId, end: null } });
    if (row === null) return null;
    await requireActiveProject(db, userId, row.projectId, this.#projectMapper);
    const current = this.#mapper.toDomain(row);
    const shouldSave = finish(current);
    if (shouldSave) {
      await db.timeEntry.update({ where: { id: current.id }, data: { end: current.range.end } });
      return { action: 'stopped', entry: current };
    }
    await db.timeEntry.delete({ where: { id: current.id } });
    return { action: 'discarded', entry: current };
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

  /**
   * Speichert eine bearbeitete Zeit mit allen Korrekturen ganz oder gar nicht (FR-33, AK-21.3).
   * `plan` erhält den aktuellen Stand aus derselben Transaktion. So beruht der Änderungssatz
   * nie auf einem veralteten Stand (AK-21.4).
   *
   * @param {number} userId angemeldeter Benutzer. Fremde Einträge ergeben NotFoundError (NFR-06).
   * @param {(state: { entries: TimeEntry[], closedProjectIds: number[] }) =>
   *   import('../../../domain/overlaps/EntryChangeSet.js').EntryChangeSet} plan
   * @returns {Promise<TimeEntry>} die gespeicherte bearbeitete Zeit, mit ID
   */
  async applyChanges(userId, plan) {
    const row = await this.#prisma.$transaction(async (db) => {
      const changes = plan(await this.#loadState(db, userId));
      const writer = new ChangeWriter(db, userId, this.#mapper, this.#projectMapper);
      for (const entry of changes.removed) await writer.remove(entry);
      for (const entry of changes.updated) await writer.update(entry);
      for (const entry of changes.added) await writer.add(entry);
      if (changes.edited.id === null) {
        return writer.add(changes.edited);
      }
      return writer.update(changes.edited);
    });
    return this.#mapper.toDomain(row);
  }

  async #loadState(db, userId) {
    const rows = await db.timeEntry.findMany({ where: { userId }, orderBy: [{ start: 'asc' }, { id: 'asc' }] });
    const closed = await db.project.findMany({
      where: { userId, status: PROJECT_STATUS.CLOSED }, select: { id: true }, orderBy: { id: 'asc' },
    });
    return { entries: rows.map((row) => this.#mapper.toDomain(row)), closedProjectIds: closed.map(({ id }) => id) };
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

/** Schreibt die Teile eines Änderungssatzes innerhalb einer Transaktion und prüft jeden Teil (FR-16, NFR-06). */
class ChangeWriter {
  #db;
  #userId;
  #mapper;
  #projectMapper;

  constructor(db, userId, mapper, projectMapper) {
    this.#db = db;
    this.#userId = userId;
    this.#mapper = mapper;
    this.#projectMapper = projectMapper;
  }

  async add(entry) {
    this.#requireOwnEntry(entry);
    await requireActiveProject(this.#db, this.#userId, entry.projectId, this.#projectMapper);
    return this.#db.timeEntry.create({ data: this.#mapper.toPersistence(entry) });
  }

  async update(entry) {
    const where = await this.#requireStored(entry);
    await requireActiveProject(this.#db, this.#userId, entry.projectId, this.#projectMapper);
    const { projectId, description, start, end } = this.#mapper.toPersistence(entry);
    await this.#db.timeEntry.updateMany({ where, data: { projectId, description, start, end } });
    return this.#db.timeEntry.findFirstOrThrow({ where });
  }

  async remove(entry) {
    const where = await this.#requireStored(entry);
    await this.#db.timeEntry.deleteMany({ where });
  }

  /** Der Eintrag gehört dem Benutzer, ist noch gespeichert und liegt auf einem aktiven Projekt. */
  async #requireStored(entry) {
    this.#requireOwnEntry(entry);
    const where = { id: entry.id, userId: this.#userId };
    const current = await this.#db.timeEntry.findFirst({ where });
    if (!current) throw new NotFoundError('Zeiteintrag nicht gefunden.');
    await requireActiveProject(this.#db, this.#userId, current.projectId, this.#projectMapper);
    return where;
  }

  #requireOwnEntry(entry) {
    if (entry.userId !== this.#userId) throw new NotFoundError('Zeiteintrag nicht gefunden.');
  }
}
