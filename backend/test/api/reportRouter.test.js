import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAppForTests } from '../support/createAppForTests.js';
import { startServer } from '../support/startServer.js';
import { FixedClock } from '../support/FixedClock.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { createCustomer } from '../../src/domain/customer/customerTypes.js';
import { Project } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../src/domain/timeEntries/TimeRange.js';

const PASSWORD = 'kaffeetasseblau';

/** Integrationstests über die ganze App: Anmeldung per Cookie, Router, Service und Repository im Speicher. */
describe('Auswertungen-API (#76)', () => {
  let server;
  let repositories;
  let cookie;
  let userId;

  beforeEach(async () => {
    repositories = new InMemoryRepositories();
    const clock = new FixedClock('2026-12-02T12:00+01:00');
    server = await startServer(createAppForTests({ repositories, clock }));
    ({ cookie, userId } = await register('anna.muster'));
  });

  afterEach(() => server.close());

  /** Registriert ein Konto und liefert das Cookie der Sitzung und die ID des Benutzers. */
  async function register(username) {
    const response = await fetch(`${server.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password: PASSWORD }),
    });
    const sessionCookie = response.headers.get('set-cookie').split(';')[0];
    const me = await fetch(`${server.baseUrl}/api/auth/me`, { headers: { Cookie: sessionCookie } });
    const { id } = await me.json();
    return { cookie: sessionCookie, userId: id };
  }

  function getWeek(query = '', headers = { Cookie: cookie }) {
    return fetch(`${server.baseUrl}/api/reports/week${query}`, { headers });
  }

  async function addWebsite() {
    const customer = await repositories.customers.create(createCustomer({
      type: 'company', companyName: 'Muster AG', street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern',
      country: 'Schweiz', id: null, userId,
    }));
    return repositories.projects.add(
      new Project({ userId, customerId: customer.id, name: 'Website', targetHours: 40 }),
    );
  }

  async function addEntry(project, start, end) {
    await repositories.timeEntries.add(new TimeEntry({
      userId, projectId: project.id, description: 'Umsetzung', range: new TimeRange(new Date(start), new Date(end)),
    }));
  }

  it('US-04 / NFR-06: antwortet ohne Anmeldung mit 401', async () => {
    const response = await getWeek('', {});

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: { message: 'Bitte zuerst anmelden.' } });
  });

  it('AK-24.1 bis AK-24.3: liefert Tage, Wochensumme, Projekte und die Nachbarwochen', async () => {
    const website = await addWebsite();
    await addEntry(website, '2026-11-23T08:00+01:00', '2026-11-23T09:30+01:00');
    await addEntry(website, '2026-11-29T22:00+01:00', '2026-11-30T01:00+01:00');

    const response = await getWeek('?date=2026-11-25');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      startDate: '2026-11-23',
      endDate: '2026-11-29',
      previousDate: '2026-11-16',
      nextDate: '2026-11-30',
      totalMinutes: 210,
      days: [
        { date: '2026-11-23', totalMinutes: 90 },
        { date: '2026-11-24', totalMinutes: 0 },
        { date: '2026-11-25', totalMinutes: 0 },
        { date: '2026-11-26', totalMinutes: 0 },
        { date: '2026-11-27', totalMinutes: 0 },
        { date: '2026-11-28', totalMinutes: 0 },
        { date: '2026-11-29', totalMinutes: 120 },
      ],
      projects: [
        { projectId: website.id, projectName: 'Website', customerName: 'Muster AG', totalMinutes: 210 },
      ],
    });
  });

  it('AK-24.4: zählt Sonntag 01:00–04:00 bei der Umstellung auf Sommerzeit als 2:00', async () => {
    await addEntry(await addWebsite(), '2026-03-29T01:00+01:00', '2026-03-29T04:00+02:00');

    const body = await (await getWeek('?date=2026-03-23')).json();

    expect(body.days.at(-1)).toEqual({ date: '2026-03-29', totalMinutes: 120 });
    expect(body.totalMinutes).toBe(120);
  });

  it('A-23: liefert ohne Datum die aktuelle Woche', async () => {
    const body = await (await getWeek()).json();

    expect(body).toMatchObject({ startDate: '2026-11-30', endDate: '2026-12-06', totalMinutes: 0, projects: [] });
  });

  it('FR-01 / NFR-06: ein anderer Benutzer sieht die Zeiten nicht', async () => {
    await addEntry(await addWebsite(), '2026-11-23T08:00+01:00', '2026-11-23T09:30+01:00');
    const other = await register('ben.beispiel');

    const body = await (await getWeek('?date=2026-11-23', { Cookie: other.cookie })).json();

    expect(body).toMatchObject({ totalMinutes: 0, projects: [] });
  });

  it.each([
    ['ein Datum, das es nicht gibt', '?date=2026-02-30'],
    ['das Format TT.MM.JJJJ', '?date=23.11.2026'],
    ['ein leeres Datum', '?date='],
    ['zwei Daten', '?date=2026-11-23&date=2026-11-24'],
  ])('NFR-02 / NFR-03: %s ergibt 400 mit dem Feld date', async (_label, query) => {
    const response = await getWeek(query);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { message: 'Bitte ein gültiges Datum angeben.', field: 'date' } });
  });
});
