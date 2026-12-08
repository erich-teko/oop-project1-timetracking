import { Project, OPEN_TIME_MESSAGE } from '../../domain/projects/Project.js';
import { BusinessRuleError } from '../../domain/errors/BusinessRuleError.js';

export class InMemoryProjectRepository {
  #rows = new Map();
  #nextId = 1;
  #hasOpenEntry;

  constructor({ hasOpenEntry }) {
    this.#hasOpenEntry = hasOpenEntry;
  }

  findById(userId, id) {
    const row = this.#rows.get(id);
    return row?.userId === userId ? copy(row) : null;
  }

  async list(userId, { activeOnly = false } = {}) {
    return [...this.#rows.values()].filter((row) => row.userId === userId && (!activeOnly || !row.isClosed())).map((row) => copy(row));
  }

  async add(project) {
    const id = this.#nextId++;
    this.#rows.set(id, copy(project, id));
    return copy(project, id);
  }

  async update(project) {
    const current = this.findById(project.userId, project.id);
    if (!current || current.isClosed()) throw new BusinessRuleError('Das Projekt ist nicht mehr aktiv.');
    current.update({ name: project.name, description: project.description, targetHours: project.targetHours });
    this.#rows.set(project.id, current);
    return copy(current);
  }

  async close(project) {
    const current = this.findById(project.userId, project.id);
    if (current?.isClosed()) return current;
    if (!current || this.#hasOpenEntry(project.userId, project.id)) throw new BusinessRuleError(OPEN_TIME_MESSAGE);
    current.close({ hasOpenEntry: false });
    this.#rows.set(project.id, current);
    return copy(current);
  }
}

function copy(project, id = project.id) {
  const { userId, customerId, status, name, description, targetHours } = project;
  return new Project({ id, userId, customerId, status, name, description, targetHours });
}
