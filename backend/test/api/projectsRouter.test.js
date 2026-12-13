import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAppForTests } from '../support/createAppForTests.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { Project } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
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
    sessionCookie = registered.headers.get('set-cookie').split(';')[0];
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
    expect(await (await send('/customer-options')).json()).toEqual([{ id: 1, name: 'Muster AG' }]);
    const created = await send('', json('POST', { ...payload, userId: 2, status: 'CLOSED' }));
    expect(created.status).toBe(201);
    const { id, status } = await created.json();
    expect(status).toBe('ACTIVE');
    expect(await repositories.projects.findById(2, id)).toBeNull();

    const updated = await send(`/${id}`, json('PATCH', { targetHours: 60 }));
    expect(await updated.json()).toMatchObject({ targetHours: 60 });

    const closed = await send(`/${id}/close`, { method: 'POST' });
    expect(await closed.json()).toMatchObject({ status: 'CLOSED' });
    expect(await (await send('?active=true')).json()).toEqual([]);
    expect(await (await send()).json()).toEqual([expect.objectContaining({ status: 'CLOSED' })]);
  });

  it('AK-10.2: antwortet bei 0 Zielstunden mit 400 und verständlicher Meldung', async () => {
    const response = await send('', json('POST', { ...payload, targetHours: 0 }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { field: 'targetHours', message: 'Zielstunden: ganze Zahl von 1 bis 9999' } });
    expect(await (await send()).json()).toEqual([]);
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
    const project = await repositories.projects.add(new Project({ ...payload, userId: 2 }));
    const response = await send(`/${project.id}`, json('PATCH', { targetHours: 50 }));
    expect(response.status).toBe(404);
  });

  it('NFR-06: jeder angemeldete Benutzer erhält eigene Projekte und Kundenoptionen', async () => {
    const registered = await fetch(`${server.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'other.user', password: 'kaffeetasseblau' }),
    });
    expect(registered.status).toBe(201);
    const otherCookie = registered.headers.get('set-cookie').split(';')[0];
    const otherSend = (path = '', options = {}) => fetch(`${server.baseUrl}/api/projects${path}`, {
      ...options,
      headers: { ...options.headers, Cookie: otherCookie },
    });

    expect(await (await otherSend('/customer-options')).json()).toEqual([{ id: 1, name: 'Muster AG' }]);
    expect((await otherSend('', json('POST', payload))).status).toBe(201);
    expect(await (await send()).json()).toEqual([]);
  });
});
