import { Project } from '../domain/projects/Project.js';
import { NotFoundError } from '../domain/errors/NotFoundError.js';
import { ValidationError } from '../domain/errors/ValidationError.js';

export class ProjectService {
  #projects;
  #customers;
  #timeEntries;

  constructor({ projects, customers, timeEntries }) {
    this.#projects = projects;
    this.#customers = customers;
    this.#timeEntries = timeEntries;
  }

  list(userId, options) { return this.#projects.list(userId, options); }

  listCustomers(userId) { return this.#customers.list(userId); }

  async create(userId, { customerId, name, description, targetHours }) {
    const project = new Project({ userId, customerId, name, description, targetHours });
    const customers = await this.#customers.list(userId);
    if (!customers.some(({ id }) => id === customerId)) {
      throw new ValidationError('Bitte einen gültigen Kunden auswählen.', { field: 'customerId' });
    }
    return this.#projects.add(project);
  }

  async update(userId, id, changes) {
    const project = await this.#load(userId, id);
    project.update(changes);
    return this.#projects.update(project);
  }

  async close(userId, id) {
    const project = await this.#load(userId, id);
    if (project.isClosed()) return project;
    project.close({ hasOpenEntry: await this.#timeEntries.hasOpenEntry(userId, id) });
    return this.#projects.close(project);
  }

  async #load(userId, id) {
    const project = await this.#projects.findById(userId, id);
    if (!project) throw new NotFoundError('Projekt nicht gefunden.');
    return project;
  }
}
