import { Project } from '../../domain/projects/Project.js';
import { NotFoundError } from '../../domain/errors/NotFoundError.js';

export class InMemoryProjectRepository {
  #rows = new Map();
  #nextId = 1;
  async findById(userId, id) {
    const row = this.#rows.get(id);
    return row?.userId === userId ? copy(row) : null;
  }

  async add(project) {
    const id = this.#nextId++;
    this.#rows.set(id, copy(project, id));
    return copy(project, id);
  }

  async update(project) {
    const current = this.#rows.get(project.id);
    if (current?.userId !== project.userId) throw new NotFoundError('Projekt nicht gefunden.');
    this.#rows.set(project.id, copy(project));
    return copy(project);
  }

}

function copy(project, id = project.id) {
  const { userId, customerId, status, name, description, targetHours } = project;
  return new Project({ id, userId, customerId, status, name, description, targetHours });
}
