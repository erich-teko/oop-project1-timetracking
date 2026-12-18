import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Repositories } from '../../src/repositories/Repositories.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { CustomerRepository } from '../../src/repositories/CustomerRepository.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { PrismaRepositories } from '../../src/repositories/prisma/PrismaRepositories.js';
import { createPrismaClient } from '../../src/repositories/prisma/createPrismaClient.js';
import { createTestDatabase } from '../support/createTestDatabase.js';
import { User } from '../../src/domain/user/User.js';
import { Username } from '../../src/domain/user/Username.js';
import { createCustomer } from '../../src/domain/customer/customerTypes.js';
import { Project } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';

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

  it('#78 / #82: verknüpft Benutzer-, Kunden-, Projekt- und Zeiteintrags-Repositories', async () => {
    const user = await context.repositories.users.create(new User({
      username: new Username('repository.integration'),
      passwordHash: 'test-hash',
    }));
    const customer = await context.repositories.customers.create(createCustomer({
      userId: user.id,
      type: 'company',
      companyName: 'Muster AG',
      street: 'Bahnhofstrasse 1',
      zip: '6003',
      city: 'Luzern',
      country: 'Schweiz',
    }));
    const project = await context.repositories.projects.add(new Project({
      userId: user.id,
      customerId: customer.id,
      name: 'Website',
      targetHours: 40,
    }));
    const startedAt = new Date('2026-12-15T09:00:00+01:00');
    const { entry } = await context.repositories.timeEntries.add(
      TimeEntry.start(user.id, project, 'Arbeit', startedAt),
    );

    expect(await context.repositories.users.findByUsername(user.username)).toMatchObject({ id: user.id });
    expect(await context.repositories.customers.findById(user.id, customer.id))
      .toMatchObject({ id: customer.id, userId: user.id });
    expect(await context.repositories.projects.findById(user.id, project.id))
      .toMatchObject({ id: project.id, customerId: customer.id, userId: user.id });
    expect(await context.repositories.timeEntries.findById(user.id, entry.id))
      .toMatchObject({ id: entry.id, projectId: project.id, userId: user.id });
  });

  it('meldet eine erreichbare Datenablage', async () => {
    expect(await context.repositories.isAvailable()).toBe(true);
  });

  it('lässt sich schliessen', async () => {
    await expect(context.repositories.close()).resolves.toBeUndefined();
  });
});
