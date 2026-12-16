import { UserRepository } from '../UserRepository.js';
import { UsernameAlreadyTakenError } from '../../domain/errors/UsernameAlreadyTakenError.js';
import { isUniqueConstraintViolation } from './prismaErrors.js';

/**
 * Speichert Benutzer in SQLite über Prisma (NFR-12).
 *
 * Der Unique-Index auf username prüft FR-02 beim Speichern selbst.
 * So kommen auch zwei gleichzeitige Registrierungen mit demselben Namen nicht beide durch.
 */
export class PrismaUserRepository extends UserRepository {
  #prisma;
  #mapper;

  /**
   * @param {{ prisma: import('../../generated/prisma/client.ts').PrismaClient, mapper: import('./UserMapper.js').UserMapper }} dependencies
   */
  constructor({ prisma, mapper }) {
    super();
    this.#prisma = prisma;
    this.#mapper = mapper;
  }

  async findByUsername(username) {
    const record = await this.#prisma.user.findUnique({ where: { username: username.value } });
    if (record === null) {
      return null;
    }
    return this.#mapper.toDomain(record);
  }

  async create(user) {
    try {
      const record = await this.#prisma.user.create({ data: this.#mapper.toPersistence(user) });
      return this.#mapper.toDomain(record);
    } catch (error) {
      if (isUniqueConstraintViolation(error)) {
        throw new UsernameAlreadyTakenError();
      }
      throw error;
    }
  }
}
