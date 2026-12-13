import { PROJECT_STATUS, OPEN_TIME_MESSAGE } from '../../../domain/projects/Project.js';
import { BusinessRuleError } from '../../../domain/errors/BusinessRuleError.js';

export class PrismaProjectRepository {
  #prisma;
  #mapper;

  constructor({ prisma, mapper }) {
    this.#prisma = prisma;
    this.#mapper = mapper;
  }

  async findById(userId, id) {
    const row = await this.#prisma.project.findFirst({ where: { id, userId } });
    return row ? this.#mapper.toDomain(row) : null;
  }

  async list(userId, { activeOnly = false } = {}) {
    const rows = await this.#prisma.project.findMany({
      where: { userId, ...(activeOnly ? { status: PROJECT_STATUS.ACTIVE } : {}) },
      orderBy: { id: 'asc' },
    });
    return rows.map((row) => this.#mapper.toDomain(row));
  }

  async add(project) {
    const row = await this.#prisma.project.create({ data: this.#mapper.toPersistence(project) });
    return this.#mapper.toDomain(row);
  }

  async update(project) {
    const { name, description, targetHours } = this.#mapper.toPersistence(project);
    const changed = await this.#prisma.project.updateMany({
      where: { id: project.id, userId: project.userId, status: PROJECT_STATUS.ACTIVE },
      data: { name, description, targetHours },
    });
    if (changed.count === 0) throw new BusinessRuleError('Das Projekt ist nicht mehr aktiv.');
    return project;
  }

  async close(project) {
    const changed = await this.#prisma.project.updateMany({
      where: {
        id: project.id,
        userId: project.userId,
        status: PROJECT_STATUS.ACTIVE,
        timeEntries: { none: { end: null } },
      },
      data: { status: PROJECT_STATUS.CLOSED },
    });
    if (changed.count === 0) {
      const current = await this.findById(project.userId, project.id);
      if (current?.isClosed()) return current;
      throw new BusinessRuleError(OPEN_TIME_MESSAGE);
    }
    return project;
  }
}
