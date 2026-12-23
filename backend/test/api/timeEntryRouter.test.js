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

/** Zeitpunkt in Schweizer Winterzeit, zum Beispiel at('2026-11-23T08:00'). */
const at = (value) => new Date(`${value}+01:00`);

/**
 * Integrationstests über die ganze App: Anmeldung per Cookie, Router, Service und Repository im Speicher.
 * Die Einträge entstehen direkt im Repository. Die Endpunkte zum Starten und Erfassen haben eigene Tests (US-14, US-16).
 */
describe('Zeiten-API (#75)', () => {
  let server;
  let repositories;
  let clock;
  let cookie;
  let userId;

  beforeEach(async () => {
    repositories = new InMemoryRepositories();
    clock = new FixedClock(at('2026-11-24T20:00'));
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

  /** GET auf /api/time-entries. Ohne sessionCookie ist niemand angemeldet. */
  function get(path, sessionCookie = cookie) {
    const headers = {};
    if (sessionCookie) {
      headers.Cookie = sessionCookie;
    }
    return fetch(`${server.baseUrl}/api/time-entries${path}`, { headers });
  }

  async function addProject(ownerId, name, customerValues) {
    const address = { street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz' };
    const customer = await repositories.customers.create(
      createCustomer({ ...address, ...customerValues, id: null, userId: ownerId }),
    );
    return repositories.projects.add(new Project({ userId: ownerId, customerId: customer.id, name, targetHours: 40 }));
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

  describe('Zugriffsschutz (US-04, NFR-06)', () => {
    it.each(['/day', '/day?date=2026-11-23', '/open-reminder'])(
      'GET /api/time-entries%s antwortet ohne Anmeldung mit 401',
      async (path) => {
        const response = await get(path, null);

        expect(response.status).toBe(401);
        expect(await response.json()).toEqual({ error: { message: 'Bitte zuerst anmelden.' } });
      },
    );

    it('FR-01 / NFR-06: ein anderer Benutzer sieht weder Einträge noch Hinweis', async () => {
      clock.setTo(at('2026-11-23T10:00'));
      const website = await addProject(userId, 'Website', { type: 'company', companyName: 'Muster AG' });
      await addEntry(website, 'Vergessen', '2026-11-22T17:00');
      await addEntry(website, 'Analyse', '2026-11-23T08:00', '2026-11-23T09:30');
      const other = await register('ben.beispiel');

      const day = await (await get('/day?date=2026-11-23', other.cookie)).json();
      const reminder = await (await get('/open-reminder', other.cookie)).json();

      expect(day.entries).toEqual([]);
      expect(day.totalMinutes).toBe(0);
      expect(reminder).toEqual({ reminder: null });
    });
  });

  describe('GET /day (US-23)', () => {
    it('AK-23.1 / AK-23.2: liefert die Einträge sortiert mit Kunde, Projekt, Dauer und Tagessumme 3:45', async () => {
      const website = await addProject(userId, 'Website', { type: 'company', companyName: 'Muster AG' });
      const hosting = await addProject(userId, 'Hosting', { type: 'private', firstName: 'Hans', lastName: 'Meier' });
      const afternoon = await addEntry(hosting, 'Server', '2026-11-23T13:00', '2026-11-23T15:15');
      const morning = await addEntry(website, 'Analyse', '2026-11-23T08:00', '2026-11-23T09:30');

      const response = await get('/day?date=2026-11-23');

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        date: '2026-11-23',
        previousDate: '2026-11-22',
        nextDate: '2026-11-24',
        totalMinutes: 225,
        entries: [
          {
            id: morning.id, projectId: website.id, startDate: '2026-11-23', startTime: '08:00',
            endDate: '2026-11-23', endTime: '09:30', isRunning: false, dayMinutes: 90, durationMinutes: 90, customerName: 'Muster AG', projectName: 'Website',
            projectClosed: false, description: 'Analyse',
          },
          {
            id: afternoon.id, projectId: hosting.id, startDate: '2026-11-23', startTime: '13:00',
            endDate: '2026-11-23', endTime: '15:15', isRunning: false, dayMinutes: 135, durationMinutes: 135, customerName: 'Meier Hans', projectName: 'Hosting',
            projectClosed: false, description: 'Server',
          },
        ],
      });
    });

    it('AK-17.3 / AK-18.3: kennzeichnet Einträge eines abgeschlossenen Projekts', async () => {
      const website = await addProject(userId, 'Website', { type: 'company', companyName: 'Muster AG' });
      const hosting = await addProject(userId, 'Hosting', { type: 'private', firstName: 'Hans', lastName: 'Meier' });
      await addEntry(website, 'Analyse', '2026-11-23T08:00', '2026-11-23T09:30');
      await addEntry(hosting, 'Server', '2026-11-23T13:00', '2026-11-23T15:15');
      const closing = await fetch(`${server.baseUrl}/api/projects/${website.id}/close`, {
        method: 'POST', headers: { Cookie: cookie },
      });
      expect(closing.ok).toBe(true);

      const body = await (await get('/day?date=2026-11-23')).json();

      expect(body.entries).toMatchObject([
        { projectName: 'Website', projectClosed: true },
        { projectName: 'Hosting', projectClosed: false },
      ]);
    });

    it('AK-23.3: zeigt den Eintrag über Mitternacht an beiden Tagen mit 2:00 von 4:00', async () => {
      const website = await addProject(userId, 'Website', { type: 'company', companyName: 'Muster AG' });
      const { id } = await addEntry(website, 'Nachtarbeit', '2026-11-23T22:00', '2026-11-24T02:00');

      const nov23 = await (await get('/day?date=2026-11-23')).json();
      const nov24 = await (await get('/day?date=2026-11-24')).json();

      const overnight = {
        id, startDate: '2026-11-23', startTime: '22:00', endDate: '2026-11-24', endTime: '02:00',
        dayMinutes: 120, durationMinutes: 240,
      };
      expect(nov23.entries).toMatchObject([overnight]);
      expect(nov23.totalMinutes).toBe(120);
      expect(nov24.entries).toMatchObject([overnight]);
      expect(nov24.totalMinutes).toBe(120);
    });

    it('AK-23.4: zeigt eine laufende Zeit ohne Ende und zählt sie bis jetzt (A-18)', async () => {
      clock.setTo(at('2026-11-23T10:30'));
      const website = await addProject(userId, 'Website', { type: 'company', companyName: 'Muster AG' });
      await addEntry(website, 'Analyse', '2026-11-23T08:00');

      const body = await (await get('/day?date=2026-11-23')).json();

      expect(body.entries).toMatchObject([
        { startTime: '08:00', endDate: null, endTime: null, isRunning: true, durationMinutes: 150 },
      ]);
      expect(body.totalMinutes).toBe(150);
    });

    it('AK-23.5 / FR-26: ohne Datum liefert er heute in Europe/Zurich mit den Nachbartagen zum Blättern', async () => {
      clock.setTo(new Date('2026-12-31T23:30:00Z'));
      // Die Sitzung läuft nach 8 Stunden ab (NFR-05). Darum meldet sich ein neues Konto zur neuen Zeit an.
      const later = await register('ben.beispiel');

      const body = await (await get('/day', later.cookie)).json();

      expect(body).toEqual({
        date: '2027-01-01', previousDate: '2026-12-31', nextDate: '2027-01-02', totalMinutes: 0, entries: [],
      });
    });

    it.each([
      ['ein Datum, das es nicht gibt', '?date=2026-02-30'],
      ['das Format TT.MM.JJJJ', '?date=23.11.2026'],
      ['ein leeres Datum', '?date='],
      ['zwei Daten', '?date=2026-11-23&date=2026-11-24'],
    ])('NFR-02 / NFR-03: %s ergibt 400 mit dem Feld date', async (_label, query) => {
      const response = await get(`/day${query}`);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: { message: 'Bitte ein gültiges Datum angeben.', field: 'date' } });
    });
  });

  describe('GET /open-reminder (US-19)', () => {
    it('AK-19.1: liefert die Zeit, die seit dem 22.11.2026 17:00 läuft, am 23.11.', async () => {
      clock.setTo(at('2026-11-23T08:00'));
      const website = await addProject(userId, 'Website', { type: 'company', companyName: 'Muster AG' });
      const open = await addEntry(website, 'Vergessen', '2026-11-22T17:00');

      const response = await get('/open-reminder');

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ reminder: { id: open.id, date: '2026-11-22', startTime: '17:00' } });
    });

    it('FR-21: liefert keinen Hinweis für eine Zeit, die seit heute läuft', async () => {
      clock.setTo(at('2026-11-23T10:00'));
      const website = await addProject(userId, 'Website', { type: 'company', companyName: 'Muster AG' });
      await addEntry(website, 'Analyse', '2026-11-23T08:00');

      expect(await (await get('/open-reminder')).json()).toEqual({ reminder: null });
    });

    it('AK-19.3: liefert keinen Hinweis mehr, sobald die offene Zeit abgeschlossen ist', async () => {
      clock.setTo(at('2026-11-23T08:00'));
      const website = await addProject(userId, 'Website', { type: 'company', companyName: 'Muster AG' });
      const open = await addEntry(website, 'Vergessen', '2026-11-22T17:00');
      expect((await (await get('/open-reminder')).json()).reminder).not.toBeNull();

      open.stop(at('2026-11-22T18:00'));
      await repositories.timeEntries.update(open);

      expect(await (await get('/open-reminder')).json()).toEqual({ reminder: null });
    });
  });
});
