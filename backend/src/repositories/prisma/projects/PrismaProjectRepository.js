import { ProjectRepository } from '../../ProjectRepository.js';
import { PROJECT_STATUS } from '../../../domain/projects/Project.js';
import { NotFoundError } from '../../../domain/errors/NotFoundError.js';
import { BusinessRuleError } from '../../../domain/errors/BusinessRuleError.js';
import { CUSTOMER_NOT_FOUND_MESSAGE } from '../../../domain/customer/customerMessages.js';
import { isForeignKeyConstraintViolation } from '../prismaErrors.js';

export class PrismaProjectRepository extends ProjectRepository {
  #prisma;
  #mapper;

  constructor({ prisma, mapper }) {
    super();
    this.#prisma = prisma;
    this.#mapper = mapper;
  }

  async findById(userId, id) {
    const row = await this.#prisma.project.findFirst({ where: { id, userId } });
    return row ? this.#mapper.toDomain(row) : null;
  }

  /**
   * Listet Projekte eines Benutzers.
   * @param {number} userId angemeldeter Benutzer
   * @param {{ activeOnly?: boolean }} options Filter für aktive Projekte
   * @returns {Promise<Project[]>}
   */
  async list(userId, { activeOnly = false } = {}) {
    const rows = await this.#prisma.project.findMany({
      where: { userId, ...(activeOnly ? { status: PROJECT_STATUS.ACTIVE } : {}) },
      orderBy: { id: 'asc' },
    });
    return rows.map((row) => this.#mapper.toDomain(row));
  }

  async add(project) {
    try {
      const row = await this.#prisma.project.create({ data: this.#mapper.toPersistence(project) });
      return this.#mapper.toDomain(row);
    } catch (error) {
      if (isForeignKeyConstraintViolation(error)) {
        throw new NotFoundError(CUSTOMER_NOT_FOUND_MESSAGE);
      }
      throw error;
    }
  }

  /**
   * Zählt Projekte je Kunde für einen Benutzer (AK-08.1, FR-10).
   * @param {number} userId angemeldeter Benutzer
   * @returns {Promise<Map<number, number>>}
   */
  async byCustomer(userId) {
    const groups = await this.#prisma.project.groupBy({
      by: ['customerId'],
      where: { userId },
      _count: { _all: true },
    });
    return new Map(groups.map(({ customerId, _count }) => [customerId, _count._all]));
  }

  async update(project) {
    const { name, description, targetHours } = this.#mapper.toPersistence(project);
    const changed = await this.#prisma.project.updateMany({
      where: { id: project.id, userId: project.userId, status: PROJECT_STATUS.ACTIVE },
      data: { name, description, targetHours },
    });
    if (!changed.count) {
      const current = await this.findById(project.userId, project.id);
      if (!current) throw new NotFoundError('Projekt nicht gefunden.');
      throw new BusinessRuleError('Abgeschlossene Projekte lassen sich nicht bearbeiten.');
    }
    const row = await this.#prisma.project.findFirstOrThrow({
      where: { id: project.id, userId: project.userId },
    });
    return this.#mapper.toDomain(row);
  }

  /**
   * Schliesst ein Projekt atomar ab, wenn kein offener Zeiteintrag besteht (FR-15).
   * @param {Project} project zu schliessendes Projekt
   * @returns {Promise<Project | null>} null, wenn ein offener Zeiteintrag den Abschluss verhindert
   * @throws {NotFoundError} wenn das Projekt fehlt oder einem anderen Benutzer gehört
   */
  async close(project) {
    return this.#prisma.$transaction(async (db) => {
      const where = {
        id: project.id,
        userId: project.userId,
        status: PROJECT_STATUS.ACTIVE,
        timeEntries: { none: { end: null } },
      };
      const changed = await db.project.updateMany({
        where,
        data: { status: PROJECT_STATUS.CLOSED },
      });
      if (changed.count > 0) {
        const row = await db.project.findFirstOrThrow({
          where: { id: project.id, userId: project.userId },
        });
        return this.#mapper.toDomain(row);
      }

      const current = await db.project.findFirst({
        where: { id: project.id, userId: project.userId },
      });
      if (!current) throw new NotFoundError('Projekt nicht gefunden.');
      return current.status === PROJECT_STATUS.CLOSED ? this.#mapper.toDomain(current) : null;
    });
  }
}
