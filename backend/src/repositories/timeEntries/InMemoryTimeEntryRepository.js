import { TimeEntry } from '../../domain/timeEntries/TimeEntry.js';
import { BusinessRuleError } from '../../domain/errors/BusinessRuleError.js';
import { NotFoundError } from '../../domain/errors/NotFoundError.js';

export class InMemoryTimeEntryRepository {
  #rows = new Map();
  #nextId = 1;
  #findProject;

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

  hasOpenEntry(userId, projectId) {
    return [...this.#rows.values()].some((row) => row.userId === userId && row.projectId === projectId && row.isOpen());
  }

  async add(entry) {
    this.#requireActiveProject(entry);
    this.#requireNoOtherOpenEntry(entry);
    const id = this.#nextId++;
    this.#rows.set(id, copy(entry, id));
    return copy(entry, id);
  }

  async update(entry) {
    this.#requireActiveProject(entry);
    const current = this.#rows.get(entry.id);
    if (current?.userId !== entry.userId || current.projectId !== entry.projectId) {
      throw new NotFoundError('Zeiteintrag nicht gefunden.');
    }
    this.#requireNoOtherOpenEntry(entry);
    this.#rows.set(entry.id, copy(entry));
    return copy(entry);
  }

  async remove(userId, id) {
    const current = this.#rows.get(id);
    if (current?.userId !== userId) return false;
    this.#requireActiveProject(current);
    return this.#rows.delete(id);
  }

  #requireNoOtherOpenEntry(entry) {
    if (entry.isOpen() && [...this.#rows.values()].some((row) => row.id !== entry.id && row.userId === entry.userId && row.isOpen())) {
      throw new BusinessRuleError('Bitte zuerst die laufende Zeit stoppen');
    }
  }

  #requireActiveProject(entry) {
    const project = this.#findProject(entry.userId, entry.projectId);
    if (!project) throw new NotFoundError('Projekt nicht gefunden.');
    if (project.isClosed()) throw new BusinessRuleError('Zeiten eines abgeschlossenen Projekts lassen sich nicht verändern.');
  }
}

function copy(entry, id = entry.id) {
  const { userId, projectId, description, range } = entry;
  return new TimeEntry({ id, userId, projectId, description, range });
}
