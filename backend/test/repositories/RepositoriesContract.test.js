import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Repositories } from '../../src/repositories/Repositories.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { CustomerRepository } from '../../src/repositories/CustomerRepository.js';
import { ProjectRepository } from '../../src/repositories/ProjectRepository.js';
import { TimeEntryRepository } from '../../src/repositories/TimeEntryRepository.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { PrismaRepositories } from '../../src/repositories/prisma/PrismaRepositories.js';
import { createPrismaClient } from '../../src/repositories/prisma/createPrismaClient.js';
import { createTestDatabase } from '../support/createTestDatabase.js';
import { User } from '../../src/domain/user/User.js';
import { Username } from '../../src/domain/user/Username.js';
import { createCustomer } from '../../src/domain/customer/customerTypes.js';
import { Project } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { BusinessRuleError } from '../../src/domain/errors/BusinessRuleError.js';
import { NotFoundError } from '../../src/domain/errors/NotFoundError.js';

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

  it('bietet die Projekte als ProjectRepository an', () => {
    expect(context.repositories.projects).toBeInstanceOf(ProjectRepository);
  });

  it('bietet die Zeiteinträge als TimeEntryRepository an', () => {
    expect(context.repositories.timeEntries).toBeInstanceOf(TimeEntryRepository);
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
    expect(await context.repositories.projects.byCustomer(user.id)).toEqual(new Map([[customer.id, 1]]));
    expect(await context.repositories.timeEntries.findById(user.id, entry.id))
      .toMatchObject({ id: entry.id, projectId: project.id, userId: user.id });
  });

  it('#60 / FR-15: verhindert das Abschliessen bei offener Zeit und erlaubt es danach', async () => {
    const user = await context.repositories.users.create(new User({
      username: new Username('project.close.integration'),
      passwordHash: 'test-hash',
    }));
    const customer = await context.repositories.customers.create(createCustomer({
      userId: user.id, type: 'company', companyName: 'Schluss AG',
      street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz',
    }));
    const project = await context.repositories.projects.add(new Project({
      userId: user.id, customerId: customer.id, name: 'Abschluss', targetHours: 1,
    }));
    const entry = TimeEntry.start(user.id, project, 'Arbeit', new Date('2026-12-15T09:00:00+01:00'));

    const { entry: savedEntry } = await context.repositories.timeEntries.add(entry);
    await expect(context.repositories.projects.close(project)).resolves.toBeNull();
    expect((await context.repositories.projects.findById(user.id, project.id)).status).toBe('ACTIVE');

    savedEntry.stop(new Date('2026-12-15T09:10:00+01:00'));
    await context.repositories.timeEntries.update(savedEntry);
    await expect(context.repositories.projects.close(project)).resolves.toMatchObject({ status: 'CLOSED' });
  });

  it('#60 / FR-15: verhindert einen inkonsistenten Zustand bei gleichzeitigem Start und Abschluss', async () => {
    const user = await context.repositories.users.create(new User({
      username: new Username('project.concurrent.integration'),
      passwordHash: 'test-hash',
    }));
    const customer = await context.repositories.customers.create(createCustomer({
      userId: user.id, type: 'company', companyName: 'Parallel AG',
      street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz',
    }));
    const project = await context.repositories.projects.add(new Project({
      userId: user.id, customerId: customer.id, name: 'Parallel', targetHours: 1,
    }));

    const results = await Promise.allSettled([
      context.repositories.projects.close(project),
      context.repositories.timeEntries.add(TimeEntry.start(
        user.id, project, 'Arbeit', new Date('2026-12-15T09:00:00+01:00'),
      )),
    ]);

    const savedProject = await context.repositories.projects.findById(user.id, project.id);
    const hasOpenEntry = await context.repositories.timeEntries.hasOpenEntry(user.id, project.id);
    expect(savedProject.isClosed()).not.toBe(hasOpenEntry);
    expect(results.some(({ status }) => status === 'fulfilled')).toBe(true);
  });

  it('#60 / AK-11.1: speichert Änderungen an Name, Beschreibung und Zielstunden', async () => {
    const user = await context.repositories.users.create(new User({
      username: new Username('proj.update.contract'),
      passwordHash: 'test-hash',
    }));
    const customer = await context.repositories.customers.create(createCustomer({
      userId: user.id, type: 'company', companyName: 'Vertrag AG',
      street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz',
    }));
    const project = await context.repositories.projects.add(new Project({
      userId: user.id, customerId: customer.id, name: 'Vorher', targetHours: 10,
    }));
    const update = new Project({
      id: project.id, userId: user.id, customerId: customer.id,
      name: 'Nachher', description: 'Neue Beschreibung', targetHours: 20,
    });

    await context.repositories.projects.update(update);

    expect(await context.repositories.projects.findById(user.id, project.id))
      .toMatchObject({ name: 'Nachher', description: 'Neue Beschreibung', targetHours: 20 });
  });

  it('#60 / AK-11.1: aktualisiert Projektfelder und serialisiert Bearbeitung und Abschluss', async () => {
    const user = await context.repositories.users.create(new User({
      username: new Username('proj.update.close'),
      passwordHash: 'test-hash',
    }));
    const customer = await context.repositories.customers.create(createCustomer({
      userId: user.id, type: 'company', companyName: 'Änderung AG',
      street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz',
    }));
    const project = await context.repositories.projects.add(new Project({
      userId: user.id, customerId: customer.id, name: 'Vorher', targetHours: 10,
    }));
    const update = new Project({
      id: project.id, userId: user.id, customerId: customer.id,
      name: 'Nachher', description: 'Aktualisiert', targetHours: 20,
    });

    const [closed, updated] = await Promise.allSettled([
      context.repositories.projects.close(project),
      context.repositories.projects.update(update),
    ]);

    expect(closed.status).toBe('fulfilled');
    const saved = await context.repositories.projects.findById(user.id, project.id);
    expect(saved.status).toBe('CLOSED');
    if (updated.status === 'fulfilled') {
      expect(saved).toMatchObject({ name: 'Nachher', description: 'Aktualisiert', targetHours: 20 });
    } else {
      expect(updated.reason).toBeInstanceOf(BusinessRuleError);
      expect(saved).toMatchObject({ name: 'Vorher', description: '', targetHours: 10 });
    }
  });

  it('#60 / FR-10: meldet die Kundenlöschsperre einheitlich', async () => {
    const user = await context.repositories.users.create(new User({
      username: new Username('proj.customer.delete.contract'),
      passwordHash: 'test-hash',
    }));
    const customer = await context.repositories.customers.create(createCustomer({
      userId: user.id, type: 'company', companyName: 'Geschützt AG',
      street: 'Bahnhofstrasse 4', zip: '6003', city: 'Luzern', country: 'Schweiz',
    }));
    await context.repositories.projects.add(new Project({
      userId: user.id, customerId: customer.id, name: 'Referenziert', targetHours: 10,
    }));

    await expect(context.repositories.customers.delete(user.id, customer.id))
      .rejects.toMatchObject({
        name: 'BusinessRuleError',
        message: 'Kunde hat noch Projekte und kann nicht gelöscht werden',
      });
  });

  it('#60 / NFR-06 / A-13: meldet fehlende und fremde Kunden beim Anlegen gleich', async () => {
    const user = await context.repositories.users.create(new User({
      username: new Username('proj.missing.customer'),
      passwordHash: 'test-hash',
    }));
    const foreignUser = await context.repositories.users.create(new User({
      username: new Username('proj.foreign.customer'),
      passwordHash: 'test-hash',
    }));
    const foreignCustomer = await context.repositories.customers.create(createCustomer({
      userId: foreignUser.id, type: 'company', companyName: 'Fremde AG',
      street: 'Bahnhofstrasse 2', zip: '6003', city: 'Luzern', country: 'Schweiz',
    }));
    const missingCustomerProject = (customerId) => new Project({
      userId: user.id, customerId, name: 'Website', targetHours: 10,
    });

    await expect(context.repositories.projects.add(missingCustomerProject(999999)))
      .rejects.toMatchObject({ name: 'NotFoundError', message: 'Kunde nicht gefunden.' });
    await expect(context.repositories.projects.add(missingCustomerProject(foreignCustomer.id)))
      .rejects.toMatchObject({ name: 'NotFoundError', message: 'Kunde nicht gefunden.' });
  });

  it('#60 / FR-10: serialisiert Projektanlage und Kundenlöschung', async () => {
    const user = await context.repositories.users.create(new User({
      username: new Username('proj.customer.delete.race'),
      passwordHash: 'test-hash',
    }));
    const customer = await context.repositories.customers.create(createCustomer({
      userId: user.id, type: 'company', companyName: 'Gleichzeitig AG',
      street: 'Bahnhofstrasse 3', zip: '6003', city: 'Luzern', country: 'Schweiz',
    }));

    const [created, deleted] = await Promise.allSettled([
      context.repositories.projects.add(new Project({
        userId: user.id, customerId: customer.id, name: 'Parallel', targetHours: 10,
      })),
      context.repositories.customers.delete(user.id, customer.id),
    ]);

    const savedProject = await context.repositories.projects.list(user.id);
    const savedCustomer = await context.repositories.customers.findById(user.id, customer.id);
    expect(created.status).not.toBe(deleted.status);
    expect(savedProject.length).toBe(savedCustomer ? 1 : 0);
    if (created.status === 'rejected') {
      expect(created.reason).toBeInstanceOf(NotFoundError);
    }
    if (deleted.status === 'rejected') {
      expect(deleted.reason).toBeInstanceOf(BusinessRuleError);
      expect(deleted.reason.message).toBe('Kunde hat noch Projekte und kann nicht gelöscht werden');
    }
  });

  it('meldet eine erreichbare Datenablage', async () => {
    expect(await context.repositories.isAvailable()).toBe(true);
  });

  it('lässt sich schliessen', async () => {
    await expect(context.repositories.close()).resolves.toBeUndefined();
  });
});
