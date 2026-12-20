import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAppForTests } from '../support/createAppForTests.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { Project } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { createCustomer } from '../../src/domain/customer/customerTypes.js';
import { startServer } from '../support/startServer.js';

const payload = { customerId: 1, name: 'Website', targetHours: 40 };
const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

describe('Projekt-API (#60)', () => {
  let server;
  let repositories;

  beforeEach(async () => {
    repositories = new InMemoryRepositories();
    server = await startServer(createAppForTests({ repositories }));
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
