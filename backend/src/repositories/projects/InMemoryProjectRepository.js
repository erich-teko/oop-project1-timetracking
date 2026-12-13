import { Project } from '../../domain/projects/Project.js';

export class InMemoryProjectRepository {
  #rows = new Map();
  #nextId = 1;
  findById(userId, id) {
    const row = this.#rows.get(id);
    return row?.userId === userId ? copy(row) : null;
  }

  async add(project) {
    const id = this.#nextId++;
    this.#rows.set(id, copy(project, id));
    return copy(project, id);
  }

}

function copy(project, id = project.id) {
  const { userId, customerId, status, name, description, targetHours } = project;
  return new Project({ id, userId, customerId, status, name, description, targetHours });
}
