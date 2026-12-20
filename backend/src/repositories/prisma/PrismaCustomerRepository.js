import { CustomerRepository } from '../CustomerRepository.js';
import { BusinessRuleError } from '../../domain/errors/BusinessRuleError.js';
import { CUSTOMER_HAS_PROJECTS_MESSAGE } from '../../domain/customer/customerMessages.js';
import { isForeignKeyConstraintViolation } from './prismaErrors.js';

/**
 * Speichert Kunden in SQLite über Prisma (NFR-12).
 *
 * Jede Abfrage filtert nach userId. Ein fremder Kunde verhält sich darum wie ein fehlender (FR-01, NFR-06).
 * Ändern und Löschen laufen über updateMany() und deleteMany(), weil die Bedingung neben der ID auch den Benutzer enthält.
 * Die Anzahl betroffener Zeilen zeigt dann, ob der Kunde da war.
 */
export class PrismaCustomerRepository extends CustomerRepository {
  #prisma;
  #mapper;

  /**
   * @param {{ prisma: import('../../generated/prisma/client.ts').PrismaClient, mapper: import('./CustomerMapper.js').CustomerMapper }} dependencies
   */
  constructor({ prisma, mapper }) {
    super();
    this.#prisma = prisma;
    this.#mapper = mapper;
  }

  async listByUser(userId) {
    const records = await this.#prisma.customer.findMany({ where: { userId }, orderBy: { id: 'asc' } });
    return records.map((record) => this.#mapper.toDomain(record));
  }

  async findById(userId, customerId) {
    const record = await this.#prisma.customer.findFirst({ where: { id: customerId, userId } });
    if (record === null) {
      return null;
    }
    return this.#mapper.toDomain(record);
  }

  async create(customer) {
    const record = await this.#prisma.customer.create({ data: this.#mapper.toPersistence(customer) });
    return this.#mapper.toDomain(record);
  }

  async update(customer) {
    const { count } = await this.#prisma.customer.updateMany({
      where: { id: customer.id, userId: customer.userId },
      data: this.#mapper.toPersistence(customer),
    });
    if (count === 0) {
      return null;
    }
    return this.findById(customer.userId, customer.id);
  }

  async delete(userId, customerId) {
    try {
      const { count } = await this.#prisma.customer.deleteMany({ where: { id: customerId, userId } });
      return count > 0;
    } catch (error) {
      if (isForeignKeyConstraintViolation(error)) {
        throw new BusinessRuleError(CUSTOMER_HAS_PROJECTS_MESSAGE);
      }
      throw error;
    }
  }
}
