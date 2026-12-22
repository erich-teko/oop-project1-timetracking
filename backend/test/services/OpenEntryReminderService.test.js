import { beforeEach, describe, expect, it } from 'vitest';
import { OpenEntryReminderService } from '../../src/services/OpenEntryReminderService.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { createCustomer } from '../../src/domain/customer/customerTypes.js';
import { Project } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../src/domain/timeEntries/TimeRange.js';
import { FixedClock } from '../support/FixedClock.js';

const USER_ID = 1;
const OTHER_USER_ID = 2;

/** Zeitpunkt in Schweizer Winterzeit, zum Beispiel at('2026-11-23T08:00'). */
const at = (value) => new Date(`${value}+01:00`);

describe('OpenEntryReminderService (#75)', () => {
  let repositories;
  let clock;
  let service;
  let website;

  beforeEach(async () => {
    repositories = new InMemoryRepositories();
    clock = new FixedClock(at('2026-11-23T08:00'));
    service = new OpenEntryReminderService({ timeEntryRepository: repositories.timeEntries, clock });
    website = await addProject(USER_ID, 'Muster AG', 'Website');
  });

  async function addProject(userId, companyName, name) {
    const customer = await repositories.customers.create(createCustomer({
      type: 'company', companyName, street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz',
      id: null, userId,
    }));
    return repositories.projects.add(new Project({ userId, customerId: customer.id, name, targetHours: 40 }));
  }

  async function addEntry(project, description, start, end) {
    let range = new TimeRange(at(start));
    if (end !== undefined) {
      range = new TimeRange(at(start), at(end));
    }
    const { entry } = await repositories.timeEntries.add(new TimeEntry({
      userId: project.userId, projectId: project.id, description, range,
    }));
    return entry;
  }

  it('AK-19.1 / FR-21: Gegeben eine Zeit läuft seit dem 22.11.2026 17:00, dann gibt es am 23.11. einen Hinweis', async () => {
    const open = await addEntry(website, 'Vergessen', '2026-11-22T17:00');

    const forgotten = await service.forgottenOpenEntry(USER_ID);

    expect(forgotten.id).toBe(open.id);
    expect(forgotten.range.start).toEqual(at('2026-11-22T17:00'));
  });

  it('FR-21: Gegeben eine Zeit läuft seit heute, dann gibt es keinen Hinweis', async () => {
    clock.setTo(at('2026-11-23T10:00'));
    await addEntry(website, 'Analyse', '2026-11-23T08:00');

    expect(await service.forgottenOpenEntry(USER_ID)).toBeNull();
  });

  it('US-19: Gegeben keine laufende Zeit, dann gibt es keinen Hinweis', async () => {
    await addEntry(website, 'Analyse', '2026-11-22T08:00', '2026-11-22T09:00');

    expect(await service.forgottenOpenEntry(USER_ID)).toBeNull();
  });

  it('AK-19.3: Gegeben die offene Zeit ist abgeschlossen, dann verschwindet der Hinweis', async () => {
    const open = await addEntry(website, 'Vergessen', '2026-11-22T17:00');
    open.stop(at('2026-11-22T18:00'));
    await repositories.timeEntries.update(open);

    expect(await service.forgottenOpenEntry(USER_ID)).toBeNull();
  });

  it('FR-01 / NFR-06: Gegeben die vergessene Zeit eines anderen Benutzers, dann gibt es keinen Hinweis', async () => {
    const otherProject = await addProject(OTHER_USER_ID, 'Fremd AG', 'Fremd');
    await addEntry(otherProject, 'Fremd', '2026-11-22T17:00');

    expect(await service.forgottenOpenEntry(USER_ID)).toBeNull();
  });
});
