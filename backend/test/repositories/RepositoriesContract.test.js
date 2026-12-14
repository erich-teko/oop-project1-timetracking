import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Repositories } from '../../src/repositories/Repositories.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { CustomerRepository } from '../../src/repositories/CustomerRepository.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { PrismaRepositories } from '../../src/repositories/prisma/PrismaRepositories.js';
import { createPrismaClient } from '../../src/repositories/prisma/createPrismaClient.js';
import { createTestDatabase } from '../support/createTestDatabase.js';

/**
 * Vertragstest: Dieselben Tests laufen gegen jede Umsetzung von Repositories.
 * So ist sichergestellt, dass sich InMemory und Prisma gleich verhalten
 * und die Composition Root sie austauschen kann.
 * Feature-Repositories folgen demselben Muster (siehe src/repositories/README.md).
 */
const implementations = [
  {
    name: 'InMemoryRepositories',
    setUp: async () => {
      const repositories = new InMemoryRepositories();
      return { repositories, tearDown: () => repositories.close() };
    },
  },
  {
    name: 'PrismaRepositories',
    setUp: async () => {
      const database = await createTestDatabase();
      const repositories = new PrismaRepositories({ prisma: createPrismaClient(database) });
      const tearDown = async () => {
        await repositories.close();
        await database.remove();
      };
      return { repositories, tearDown };
    },
  },
];

describe.each(implementations)('Vertrag von Repositories: $name', ({ setUp }) => {
  let context;

  beforeAll(async () => {
    context = await setUp();
  });

  afterAll(() => context.tearDown());

  it('ist eine Repositories-Umsetzung', () => {
    expect(context.repositories).toBeInstanceOf(Repositories);
  });

  it('bietet die Benutzer als UserRepository an', () => {
    expect(context.repositories.users).toBeInstanceOf(UserRepository);
  });

  it('bietet die Kunden als CustomerRepository an', () => {
    expect(context.repositories.customers).toBeInstanceOf(CustomerRepository);
  });

  it('meldet eine erreichbare Datenablage', async () => {
    expect(await context.repositories.isAvailable()).toBe(true);
  });

  it('lässt sich schliessen', async () => {
    await expect(context.repositories.close()).resolves.toBeUndefined();
  });
});
