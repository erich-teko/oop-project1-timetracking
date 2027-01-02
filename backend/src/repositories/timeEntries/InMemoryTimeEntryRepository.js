import { TimeEntry } from '../../domain/timeEntries/TimeEntry.js';
import { NotFoundError } from '../../domain/errors/NotFoundError.js';
import { InMemoryWriteLock } from '../InMemoryWriteLock.js';
import { TimeEntryRepository } from '../TimeEntryRepository.js';

export class InMemoryTimeEntryRepository extends TimeEntryRepository {
  #rows = new Map();
  #nextId = 1;
  #findProject;
  #writeLock;

  constructor({ findProject, writeLock = new InMemoryWriteLock() }) {
    super();
    this.#findProject = findProject;
    this.#writeLock = writeLock;
  }

  async findById(userId, id) {
    const row = this.#rows.get(id);
    return row?.userId === userId ? copy(row) : null;
  }

  async list(userId) {
    return [...this.#rows.values()].filter((row) => row.userId === userId)
      .sort((a, b) => a.range.start - b.range.start || a.id - b.id).map((row) => copy(row));
  }

  /**
   * Einträge des Benutzers, die ab from und vor to beginnen, und dazu seine offene Zeit,
   * auch wenn sie vor from beginnt (US-23, US-24, A-18). Nach Beginn sortiert, jeder Eintrag nur einmal.
   * Alle Einträge stammen aus demselben Datenstand.
   * @param {number} userId
   * @param {Date} from inklusive
   * @param {Date} to exklusive
   * @returns {Promise<TimeEntry[]>}
   */
  async listStartingBetweenOrOpen(userId, from, to) {
    const entries = await this.list(userId);
    return entries.filter((entry) => entry.isOpen() || (entry.range.start >= from && entry.range.start < to));
  }

  /**
   * Die offene Zeit des Benutzers (US-19). Es gibt höchstens eine (FR-20).
   * @param {number} userId
   * @returns {Promise<TimeEntry | null>}
   */
  async findOpen(userId) {
    const entries = await this.list(userId);
    const open = entries.find((entry) => entry.isOpen());
    if (open === undefined) {
      return null;
    }
    return open;
  }

  async hasOpenEntry(userId, projectId) {
    return [...this.#rows.values()].some((row) => row.userId === userId && row.projectId === projectId && row.isOpen());
  }

  /**
   * @typedef {{ action: 'stopped' | 'discarded', entry: TimeEntry }} FinishedEntry
   *   gestoppte oder verworfene laufende Zeit (FR-19)
   */

  /**
   * Speichert einen neuen Eintrag. Eine offene Zeit beendet dabei die laufende (US-14, FR-20).
   * @param {TimeEntry} entry
   * @throws {import('../../domain/errors/BusinessRuleError.js').BusinessRuleError} bei FR-16, FR-21 oder A-24
   * @returns {Promise<{ entry: TimeEntry, previousEntry: FinishedEntry | null }>}
   */
  async add(entry) {
    return this.#serialize(async () => {
      await this.#requireActiveProject(entry.userId, entry.projectId);
      let previousEntry = null;
      if (entry.isOpen()) {
        entry.assertStartsAfterAll(await this.list(entry.userId));
        previousEntry = await this.#finishOpenEntry(entry.userId, (current) => current.stopForNewEntry(entry));
      }
      const id = this.#nextId++;
      this.#rows.set(id, copy(entry, id));
      return { entry: copy(entry, id), previousEntry };
    });
  }

  /**
   * Stoppt die laufende Zeit des Benutzers. Unter einer Minute wird sie gelöscht (US-15, FR-19).
   * @param {number} userId
   * @param {Date} now aktuelle Zeit
   * @returns {Promise<FinishedEntry | null>} null, wenn keine Zeit läuft
   */
  async stopOpen(userId, now) {
    return this.#serialize(() => this.#finishOpenEntry(userId, (current) => current.stopOrDiscard(now)));
  }

  async update(entry) {
    return this.#serialize(async () => {
      const current = this.#rows.get(entry.id);
      if (current?.userId !== entry.userId) {
        throw new NotFoundError('Zeiteintrag nicht gefunden.');
      }
      await this.#requireActiveProject(current.userId, current.projectId);
      await this.#requireActiveProject(entry.userId, entry.projectId);
      this.#requireNoOtherOpenEntry(entry);
      this.#rows.set(entry.id, copy(entry));
      return copy(entry);
    });
  }

  /**
   * Speichert eine bearbeitete Zeit mit allen Korrekturen ganz oder gar nicht (FR-33, AK-21.3).
   * Gleicher Vertrag wie PrismaTimeEntryRepository.applyChanges.
   * Alle Änderungen gehen zuerst auf eine Kopie. Erst wenn alle gelingen, gilt die Kopie.
   *
   * @param {number} userId
   * @param {(state: { entries: TimeEntry[], closedProjectIds: number[] }) =>
   *   import('../../domain/overlaps/EntryChangeSet.js').EntryChangeSet} plan
   * @returns {Promise<TimeEntry>} die gespeicherte bearbeitete Zeit, mit ID
   */
  async applyChanges(userId, plan) {
    return this.#serialize(async () => {
      const entries = await this.list(userId);
      const changes = plan({ entries, closedProjectIds: await this.#closedProjectIds(userId, entries) });
      const draft = new Map(this.#rows);
      let nextId = this.#nextId;
      const write = async (entry) => {
        await this.#requireWritable(draft, userId, entry);
        const id = entry.id ?? nextId++;
        draft.set(id, copy(entry, id));
        return copy(entry, id);
      };
      for (const entry of changes.removed) {
        await this.#requireWritable(draft, userId, entry);
        draft.delete(entry.id);
      }
      for (const entry of [...changes.updated, ...changes.added]) await write(entry);
      const saved = await write(changes.edited);
      this.#rows = draft;
      this.#nextId = nextId;
      return saved;
    });
  }

  async #closedProjectIds(userId, entries) {
    const projectIds = [...new Set(entries.map((entry) => entry.projectId))];
    const projects = await Promise.all(projectIds.map((id) => this.#findProject(userId, id)));
    return projects.filter((project) => project?.isClosed())
      .map((project) => project.id).sort((a, b) => a - b);
  }

  /** Eigener Eintrag (NFR-06), bei einer Änderung noch vorhanden, alle Projekte aktiv (FR-16). */
  async #requireWritable(rows, userId, entry) {
    if (entry.userId !== userId) throw new NotFoundError('Zeiteintrag nicht gefunden.');
    if (entry.id !== null) {
      const current = rows.get(entry.id);
      if (current?.userId !== userId) throw new NotFoundError('Zeiteintrag nicht gefunden.');
      await this.#requireActiveProject(userId, current.projectId);
    }
    await this.#requireActiveProject(userId, entry.projectId);
  }

  async remove(userId, id) {
    return this.#serialize(async () => {
      const current = this.#rows.get(id);
      if (current?.userId !== userId) return false;
      await this.#requireActiveProject(current.userId, current.projectId);
      return this.#rows.delete(id);
    });
  }

  /** @param {(current: TimeEntry) => boolean} finish beendet den Eintrag, false heisst verwerfen */
  async #finishOpenEntry(userId, finish) {
    const current = await this.findOpen(userId);
    if (current === null) return null;
    await this.#requireActiveProject(userId, current.projectId);
    const shouldSave = finish(current);
    if (shouldSave) {
      this.#rows.set(current.id, copy(current));
      return { action: 'stopped', entry: current };
    }
    this.#rows.delete(current.id);
    return { action: 'discarded', entry: current };
  }

  #requireNoOtherOpenEntry(entry) {
    const hasOtherOpenEntry = [...this.#rows.values()]
      .some((row) => row.id !== entry.id && row.userId === entry.userId && row.isOpen());
    TimeEntry.assertNoOtherOpenEntry(entry, hasOtherOpenEntry);
  }

  async #serialize(action) {
    return this.#writeLock.run(action);
  }

  async #requireActiveProject(userId, projectId) {
    const project = await this.#findProject(userId, projectId);
    if (!project) throw new NotFoundError('Projekt nicht gefunden.');
    project.assertCanChangeTimeEntries();
  }
}

function copy(entry, id = entry.id) {
  const { userId, projectId, description, range } = entry;
  return new TimeEntry({ id, userId, projectId, description, range });
}
