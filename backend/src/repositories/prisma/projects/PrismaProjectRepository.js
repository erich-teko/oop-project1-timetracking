import { NotFoundError } from '../../../domain/errors/NotFoundError.js';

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

  async add(project) {
    const row = await this.#prisma.project.create({ data: this.#mapper.toPersistence(project) });
    return this.#mapper.toDomain(row);
  }

  async update(project) {
    const data = this.#mapper.toPersistence(project);
    const changed = await this.#prisma.project.updateMany({
      where: { id: project.id, userId: project.userId },
      data,
    });
    if (!changed.count) throw new NotFoundError('Projekt nicht gefunden.');
    const row = await this.#prisma.project.findFirstOrThrow({
      where: { id: project.id, userId: project.userId },
    });
    return this.#mapper.toDomain(row);
  }

}
