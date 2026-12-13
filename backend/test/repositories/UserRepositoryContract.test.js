import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { InMemoryUserRepository } from '../../src/repositories/InMemoryUserRepository.js';
import { PrismaUserRepository } from '../../src/repositories/prisma/PrismaUserRepository.js';
import { UserMapper } from '../../src/repositories/prisma/UserMapper.js';
import { createPrismaClient } from '../../src/repositories/prisma/createPrismaClient.js';
import { User } from '../../src/domain/user/User.js';
import { Username } from '../../src/domain/user/Username.js';
import { UsernameAlreadyTakenError } from '../../src/domain/errors/UsernameAlreadyTakenError.js';
import { createTestDatabase } from '../support/createTestDatabase.js';

// Platzhalter, kein echter bcrypt-Hash.
const PASSWORD_HASH = '$2b$10$abc';

/**
 * Vertragstest: Dieselben Tests laufen gegen jede Umsetzung von UserRepository.
 * createRepository() liefert vor jedem Test ein Repository ohne Benutzer.
 */
const implementations = [
  {
    name: 'InMemoryUserRepository',
    setUp: async () => ({
      createRepository: async () => new InMemoryUserRepository(),
      tearDown: async () => {},
    }),
  },
  {
    name: 'PrismaUserRepository',
    setUp: async () => {
      const database = await createTestDatabase();
      const prisma = createPrismaClient(database);
      const createRepository = async () => {
        await prisma.user.deleteMany();
        return new PrismaUserRepository({ prisma, mapper: new UserMapper() });
      };
      const tearDown = async () => {
        await prisma.$disconnect();
        await database.remove();
      };
      return { createRepository, tearDown };
    },
  },
];

function newUser(name) {
  return new User({ username: new Username(name), passwordHash: PASSWORD_HASH });
}

describe.each(implementations)('Vertrag von UserRepository: $name', ({ setUp }) => {
  let context;
  let repository;

  beforeAll(async () => {
    context = await setUp();
  });

  beforeEach(async () => {
    repository = await context.createRepository();
  });

  afterAll(() => context.tearDown());

  it('US-01: vergibt beim Speichern eine ID', async () => {
    const saved = await repository.create(newUser('anna.muster'));

    expect(saved).toBeInstanceOf(User);
    expect(Number.isInteger(saved.id)).toBe(true);
    expect(saved.id).toBeGreaterThan(0);
  });

  it('US-01: vergibt jedem Benutzer eine eigene ID', async () => {
    const first = await repository.create(newUser('anna.muster'));
    const second = await repository.create(newUser('max.muster'));

    expect(second.id).not.toBe(first.id);
  });

  it('US-01: findet einen gespeicherten Benutzer über den Benutzernamen', async () => {
    const saved = await repository.create(newUser('anna.muster'));

    const found = await repository.findByUsername(new Username('anna.muster'));

    expect(found).toBeInstanceOf(User);
    expect(found.id).toBe(saved.id);
    expect(found.username.value).toBe('anna.muster');
    expect(found.passwordHash).toBe(PASSWORD_HASH);
  });

  it('FR-02: findet "anna.muster" auch über "Anna.Muster"', async () => {
    const saved = await repository.create(newUser('anna.muster'));

    const found = await repository.findByUsername(new Username('Anna.Muster'));

    expect(found).not.toBeNull();
    expect(found.id).toBe(saved.id);
  });

  it('US-01: liefert null für einen unbekannten Benutzernamen', async () => {
    const found = await repository.findByUsername(new Username('anna.muster'));

    expect(found).toBeNull();
  });

  it('AK-01.2: speichert einen vergebenen Benutzernamen nicht ein zweites Mal', async () => {
    const first = await repository.create(newUser('anna.muster'));

    await expect(repository.create(newUser('Anna.Muster'))).rejects.toThrow(UsernameAlreadyTakenError);

    const found = await repository.findByUsername(new Username('anna.muster'));
    expect(found.id).toBe(first.id);
  });
});
