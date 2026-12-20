import { TimeEntry } from '../../domain/timeEntries/TimeEntry.js';
import { NotFoundError } from '../../domain/errors/NotFoundError.js';

export class InMemoryTimeEntryRepository {
  #rows = new Map();
  #nextId = 1;
  #findProject;
  #lastWrite = Promise.resolve();

  constructor({ findProject }) {
    this.#findProject = findProject;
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
   * Einträge des Benutzers, die ab from und vor to beginnen, nach Beginn sortiert (US-23).
   * @param {number} userId
   * @param {Date} from inklusive
   * @param {Date} to exklusive
   * @returns {Promise<TimeEntry[]>}
   */
  async listStartingBetween(userId, from, to) {
    const entries = await this.list(userId);
    return entries.filter((entry) => entry.range.start >= from && entry.range.start < to);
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
   * @param {TimeEntry} entry
   * @returns {Promise<{ entry: TimeEntry, previousEntry: { action: 'stopped' | 'discarded', entry: TimeEntry } | null }>}
   */
  async add(entry) {
    return this.#serialize(async () => {
      await this.#requireActiveProject(entry.userId, entry.projectId);
      const previousEntry = entry.isOpen() ? await this.#stopExistingOpenEntry(entry) : null;
      const id = this.#nextId++;
      this.#rows.set(id, copy(entry, id));
      return { entry: copy(entry, id), previousEntry };
    });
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

  async remove(userId, id) {
    return this.#serialize(async () => {
      const current = this.#rows.get(id);
      if (current?.userId !== userId) return false;
      await this.#requireActiveProject(current.userId, current.projectId);
      return this.#rows.delete(id);
    });
  }

  async #stopExistingOpenEntry(entry) {
    const current = [...this.#rows.values()].find((row) => row.userId === entry.userId && row.isOpen());
    if (!current) return null;
    await this.#requireActiveProject(current.userId, current.projectId);
    const shouldSave = current.stopForNewEntry(entry);
    if (shouldSave) {
      const stopped = copy(current);
      this.#rows.set(current.id, stopped);
      return { action: 'stopped', entry: stopped };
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
    const previousWrite = this.#lastWrite;
    let release;
    this.#lastWrite = new Promise((resolve) => { release = resolve; });
    await previousWrite;
    try {
      return await action();
    } finally {
      release();
    }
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
