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

}
