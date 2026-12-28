import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAppForTests } from '../support/createAppForTests.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { Project } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { createCustomer } from '../../src/domain/customer/customerTypes.js';
import { startServer } from '../support/startServer.js';
import { TimeRange } from '../../src/domain/timeEntries/TimeRange.js';
import { FixedClock } from '../support/FixedClock.js';

const payload = { customerId: 1, name: 'Website', targetHours: 40 };
const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

describe('Projekt-API (#60)', () => {
  let server;
  let repositories;
  let clock;

  beforeEach(async () => {
    repositories = new InMemoryRepositories();
    clock = new FixedClock('2026-12-03T09:00:59Z');
    server = await startServer(createAppForTests({ repositories, clock }));
    const registered = await fetch(`${server.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'project.user', password: 'kaffeetasseblau' }),
    });
    expect(registered.status).toBe(201);
    const user = await registered.json();
    sessionCookie = registered.headers.get('set-cookie').split(';')[0];
    await repositories.customers.create(createCustomer({
      userId: user.id, type: 'company', companyName: 'Muster AG',
      street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz',
    }));
  });
  afterEach(async () => server.close());

  let sessionCookie;
  const send = (path = '', options = {}) => fetch(`${server.baseUrl}/api/projects${path}`, {
    ...options,
    headers: { ...options.headers, Cookie: sessionCookie },
  });

  it.each([
    ['AK-13.2', 40, [1440, 360], 1800, 75, false],
    ['AK-13.3', 40, [1440, 1080], 2520, 105, true],
    ['AK-13.4', 3, [60], 60, 33, false],
    ['AK-13.1', 40, [], 0, 0, false],
  ])('%s: liefert Ist-Minuten, gerundete Prozent und Hervorhebung', async (_id, targetHours, durations, actualMinutes, budgetPercent, isOverBudget) => {
    const description = 'Neue Website\nmit Formular';
    const created = await send('', json('POST', { ...payload, targetHours, description }));
    const project = await created.json();
    for (const [index, duration] of durations.entries()) {
      const start = new Date(`2026-12-0${index + 1}T00:00Z`);
      await repositories.timeEntries.add(new TimeEntry({
        userId: 1, projectId: project.id, description: 'Arbeit',
        range: new TimeRange(start, new Date(start.getTime() + duration * 60_000)),
      }));
    }
    const response = await send('?userId=2');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([{ ...project, actualMinutes, budgetPercent, isOverBudget }]);
    expect(project.description).toBe(description);
    expect((await repositories.projects.findById(1, project.id)).status).toBe('ACTIVE');
    if (isOverBudget) {
      const saved = await repositories.projects.findById(1, project.id);
      await expect(repositories.timeEntries.add(TimeEntry.start(1, saved, 'Weitere Arbeit', clock.now())))
        .resolves.toMatchObject({ entry: { projectId: project.id } });
    }
  });

  it('AK-13.5: liefert auch nach Abschluss die vollständige Beschreibung mit Zeilenumbrüchen', async () => {
    const description = `${'A'.repeat(995)}\n${'B'.repeat(1004)}`;
    const project = await (await send('', json('POST', { ...payload, description }))).json();
    await send(`/${project.id}/close`, { method: 'POST' });
    expect(await (await send()).json()).toEqual([
      { ...project, status: 'CLOSED', actualMinutes: 0, budgetPercent: 0, isOverBudget: false },
    ]);
    expect(await (await send('?active=true')).json()).toEqual([]);
  });

  it('A-18 / NFR-06: zählt eigene laufende Zeiten bis zur aktuellen Minute und keine fremden Zeiten', async () => {
    const project = await (await send('', json('POST', payload))).json();
    const own = await repositories.projects.findById(1, project.id);
    await repositories.timeEntries.add(TimeEntry.start(1, own, 'Arbeit', new Date('2026-12-01T08:00:59Z')));
    await repositories.customers.create(createCustomer({
      userId: 2, type: 'company', companyName: 'Fremde AG',
      street: 'Bahnhofstrasse 2', zip: '6003', city: 'Luzern', country: 'Schweiz',
    }));
    const foreign = await repositories.projects.add(new Project({ ...payload, userId: 2, customerId: 2 }));
    await repositories.timeEntries.add(TimeEntry.start(2, foreign, 'Geheim', new Date('2026-12-01T00:00Z')));
    expect(await (await send()).json()).toEqual([
      { ...project, actualMinutes: 2940, budgetPercent: 123, isOverBudget: true },
    ]);
    clock.setTo('2026-12-03T09:01:59Z');
    expect((await (await send()).json())[0].actualMinutes).toBe(2941);
  });

  it('AK-04.3: schützt Projekt-Endpunkte vor nicht angemeldeten Anfragen', async () => {
    const response = await fetch(`${server.baseUrl}/api/projects`);
    expect(response.status).toBe(401);
  });

  it('AK-10.1 / AK-11.1 / AK-12.1 / AK-12.3: anlegen, bearbeiten, abschliessen und aktive Projekte abrufen', async () => {
    const created = await send('', json('POST', { ...payload, userId: 2, status: 'CLOSED' }));
    expect(created.status).toBe(201);
    const { id, status } = await created.json();
    expect(status).toBe('ACTIVE');
    expect(await repositories.projects.findById(2, id)).toBeNull();

    const updated = await send(`/${id}`, json('PUT', { name: 'Website', targetHours: 60 }));
    expect(await updated.json()).toMatchObject({ targetHours: 60 });

    const closed = await send(`/${id}/close`, { method: 'POST' });
    expect(await closed.json()).toMatchObject({ status: 'CLOSED' });
    expect(await (await send('?active=true')).json()).toEqual([]);
    expect(await (await send()).json()).toEqual([expect.objectContaining({ status: 'CLOSED' })]);
  });

  it('NFR-06: entfernt den Projekt-Endpunkt für Kundenoptionen', async () => {
    const response = await send('/customer-options');

    expect(response.status).toBe(404);
  });

  it('AK-10.2: antwortet bei 0 Zielstunden mit 400 und verständlicher Meldung', async () => {
    const response = await send('', json('POST', { ...payload, targetHours: 0 }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { field: 'targetHours', message: 'Zielstunden: ganze Zahl von 1 bis 9999' } });
    expect(await (await send()).json()).toEqual([]);
  });

  it('AK-11.1: PUT verlangt Name und Zielstunden', async () => {
    const project = await (await send('', json('POST', payload))).json();
    const response = await send(`/${project.id}`, json('PUT', { targetHours: 60 }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: { field: 'name', message: 'Name: 1 bis 80 Zeichen' },
    });
  });

  it('AK-12.2: offener Zeiteintrag ergibt 409, Projekt bleibt aktiv', async () => {
    const { id } = await (await send('', json('POST', payload))).json();
    const project = await repositories.projects.findById(1, id);
    await repositories.timeEntries.add(TimeEntry.start(1, project, 'Umsetzung', new Date('2026-12-08T08:00Z')));
    const response = await send(`/${id}/close`, { method: 'POST' });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: { message: 'Bitte zuerst die laufende Zeit stoppen' } });
    expect((await repositories.projects.findById(1, id)).status).toBe('ACTIVE');
  });

  it('NFR-06: fremde Projekt-ID ergibt 404', async () => {
    await repositories.customers.create(createCustomer({
      userId: 2, type: 'company', companyName: 'Fremde AG',
      street: 'Bahnhofstrasse 2', zip: '6003', city: 'Luzern', country: 'Schweiz',
    }));
    const project = await repositories.projects.add(new Project({ ...payload, customerId: 2, userId: 2 }));
    const response = await send(`/${project.id}`, json('PUT', { name: 'Änderung', targetHours: 50 }));
    expect(response.status).toBe(404);
  });

  it('NFR-06: jeder angemeldete Benutzer erhält nur eigene Projekte und Kunden', async () => {
    const registered = await fetch(`${server.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'other.user', password: 'kaffeetasseblau' }),
    });
    expect(registered.status).toBe(201);
    const otherUser = await registered.json();
    const otherCookie = registered.headers.get('set-cookie').split(';')[0];
    await repositories.customers.create(createCustomer({
      userId: otherUser.id, type: 'company', companyName: 'Andere AG',
      street: 'Bahnhofstrasse 3', zip: '6003', city: 'Luzern', country: 'Schweiz',
    }));
    const otherSend = (path = '', options = {}) => fetch(`${server.baseUrl}/api/projects${path}`, {
      ...options,
      headers: { ...options.headers, Cookie: otherCookie },
    });

    const customers = await fetch(`${server.baseUrl}/api/customers`, { headers: { Cookie: otherCookie } });
    expect((await customers.json()).map(({ displayName }) => displayName)).toEqual(['Andere AG']);
    const ownProject = await otherSend('', json('POST', { ...payload, customerId: 2 }));
    expect(ownProject.status).toBe(201);
    const foreignProject = await send('', json('POST', { ...payload, customerId: 2 }));
    expect(foreignProject.status).toBe(404);
    expect(await foreignProject.json()).toEqual({ error: { message: 'Kunde nicht gefunden.' } });
    expect(await (await send()).json()).toEqual([]);
    expect(await (await otherSend()).json()).toHaveLength(1);
  });
});
