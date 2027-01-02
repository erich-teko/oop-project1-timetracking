import { ProjectRepository } from '../ProjectRepository.js';
import { Project } from '../../domain/projects/Project.js';
import { BusinessRuleError } from '../../domain/errors/BusinessRuleError.js';
import { NotFoundError } from '../../domain/errors/NotFoundError.js';
import { CUSTOMER_NOT_FOUND_MESSAGE } from '../../domain/customer/customerMessages.js';
import { InMemoryWriteLock } from '../InMemoryWriteLock.js';

export class InMemoryProjectRepository extends ProjectRepository {
  #rows = new Map();
  #nextId = 1;
  #findCustomer;
  #hasOpenEntry;
  #writeLock;

  constructor({ findCustomer, hasOpenEntry, writeLock = new InMemoryWriteLock() }) {
    super();
    this.#findCustomer = findCustomer;
    this.#hasOpenEntry = hasOpenEntry;
    this.#writeLock = writeLock;
  }

  async findById(userId, id) {
    const row = this.#rows.get(id);
    return row?.userId === userId ? copy(row) : null;
  }

  /**
   * Listet Projekte eines Benutzers.
   * @param {number} userId angemeldeter Benutzer
   * @param {{ activeOnly?: boolean }} options Filter für aktive Projekte
   * @returns {Promise<Project[]>}
   */
  async list(userId, { activeOnly = false } = {}) {
    return [...this.#rows.values()].filter((row) => row.userId === userId && (!activeOnly || !row.isClosed())).map((row) => copy(row));
  }

  async add(project) {
    return this.#writeLock.run(async () => {
      const customer = await this.#findCustomer(project.userId, project.customerId);
      if (!customer) throw new NotFoundError(CUSTOMER_NOT_FOUND_MESSAGE);
      const id = this.#nextId++;
      this.#rows.set(id, copy(project, id));
      return copy(project, id);
    });
  }

  /**
   * Zählt Projekte je Kunde für einen Benutzer (AK-08.1, FR-10).
   * @param {number} userId angemeldeter Benutzer
   * @returns {Promise<Map<number, number>>}
   */
  async byCustomer(userId) {
    const counts = new Map();
    for (const project of this.#rows.values()) {
      if (project.userId === userId) {
        counts.set(project.customerId, (counts.get(project.customerId) ?? 0) + 1);
      }
    }
    return counts;
  }

  async update(project) {
    return this.#writeLock.run(async () => {
      const current = await this.findById(project.userId, project.id);
      if (!current) throw new NotFoundError('Projekt nicht gefunden.');
      if (current.isClosed()) throw new BusinessRuleError('Abgeschlossene Projekte lassen sich nicht bearbeiten.');
      const updated = new Project({
        id: current.id,
        userId: current.userId,
        customerId: current.customerId,
        status: current.status,
        name: project.name,
        description: project.description,
        targetHours: project.targetHours,
      });
      this.#rows.set(project.id, updated);
      return copy(updated);
    });
  }

  /**
   * Schliesst ein Projekt ab, wenn kein offener Zeiteintrag besteht (FR-15).
   * @param {Project} project zu schliessendes Projekt
   * @returns {Promise<Project | null>} null, wenn ein offener Zeiteintrag den Abschluss verhindert
   * @throws {NotFoundError} wenn das Projekt fehlt oder einem anderen Benutzer gehört
   */
  async close(project) {
    return this.#writeLock.run(async () => {
      const current = await this.findById(project.userId, project.id);
      if (!current) throw new NotFoundError('Projekt nicht gefunden.');
      if (current.isClosed()) return current;
      if (await this.#hasOpenEntry(project.userId, project.id)) return null;
      current.close();
      this.#rows.set(project.id, current);
      return copy(current);
    });
  }
}

function copy(project, id = project.id) {
  const { userId, customerId, status, name, description, targetHours } = project;
  return new Project({ id, userId, customerId, status, name, description, targetHours });
}
