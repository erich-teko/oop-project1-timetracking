import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAppForTests } from '../support/createAppForTests.js';
import { startServer } from '../support/startServer.js';
import { FixedClock } from '../support/FixedClock.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { createCustomer } from '../../src/domain/customer/customerTypes.js';
import { Project } from '../../src/domain/projects/Project.js';

/** Zeitpunkt in Schweizer Winterzeit, zum Beispiel at('2026-11-23T08:00'). */
const at = (value) => new Date(`${value}+01:00`);

/** Integrationstests über die ganze App: Anmeldung, Router, Service und Repository im Speicher. */
describe('Stoppuhr-API (#61)', () => {
  let server;
  let repositories;
  let clock;
  let anna;
  let website;
  let hosting;

  beforeEach(async () => {
    repositories = new InMemoryRepositories();
    clock = new FixedClock(at('2026-11-23T08:00:40'));
    server = await startServer(createAppForTests({ repositories, clock }));
    anna = await register('anna.muster');
    website = await addProject(anna.userId, 'Website');
    hosting = await addProject(anna.userId, 'Hosting');
  });

  afterEach(() => server.close());

  async function register(username) {
    const response = await fetch(`${server.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password: 'kaffeetasseblau' }),
    });
    const cookie = response.headers.get('set-cookie').split(';')[0];
    const me = await fetch(`${server.baseUrl}/api/auth/me`, { headers: { Cookie: cookie } });
    return { cookie, userId: (await me.json()).id };
  }

  async function addProject(userId, name) {
    const customer = await repositories.customers.create(createCustomer({
      id: null, userId, type: 'company', companyName: 'Muster AG',
      street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz',
    }));
    return repositories.projects.add(new Project({ userId, customerId: customer.id, name, targetHours: 40 }));
  }

  /** Ohne cookie (null) ist niemand angemeldet. */
  async function send(method, path, body, cookie = anna.cookie) {
    const headers = { 'Content-Type': 'application/json' };
    if (cookie !== null) headers.Cookie = cookie;
    const options = { method, headers };
    if (body !== undefined) options.body = JSON.stringify(body);
    const response = await fetch(`${server.baseUrl}/api/time-entries${path}`, options);
    return { status: response.status, body: await response.json() };
  }

  function startAt(time, project, description = 'Analyse') {
    clock.setTo(at(time));
    return send('POST', '/start', { projectId: project.id, description });
  }

  function stopAt(time) {
    clock.setTo(at(time));
    return send('POST', '/stop');
  }

  async function dayEntries() {
    const { body } = await send('GET', '/day?date=2026-11-23');
    return body.entries.map(({ projectName, startTime, endTime, isRunning }) => ({
      projectName, startTime, endTime, isRunning,
    }));
  }

  describe('POST /start (US-14)', () => {
    it('AK-14.1: startet um 08:00:40 eine Zeit mit Beginn 08:00', async () => {
      const { status, body } = await startAt('2026-11-23T08:00:40', website);

      const running = {
        id: expect.any(Number), projectId: website.id, projectName: 'Website', description: 'Analyse',
        startDate: '2026-11-23', startTime: '08:00',
      };
      expect(status).toBe(201);
      expect(body).toEqual({ running, message: 'Website gestartet', stoppedEntry: null });
      expect((await send('GET', '/running')).body).toEqual({ running });
    });

    it('AK-14.2 / AK-23.4: stoppt Website und startet Hosting, beide stehen in der Tagesliste', async () => {
      const { body: first } = await startAt('2026-11-23T08:00', website);

      const { body } = await startAt('2026-11-23T10:15:30', hosting);

      expect(body.message).toBe('Website gestoppt, Hosting gestartet');
      expect(body.stoppedEntry).toEqual({ id: first.running.id, endDate: '2026-11-23', endTime: '10:15' });
      expect(await dayEntries()).toEqual([
        { projectName: 'Website', startTime: '08:00', endTime: '10:15', isRunning: false },
        { projectName: 'Hosting', startTime: '10:15', endTime: null, isRunning: true },
      ]);
    });

    it('AK-14.3: lehnt den Start am Montag mit 409 ab, wenn eine Zeit seit Sonntag läuft', async () => {
      await startAt('2026-11-22T17:00', website);

      const { status, body } = await startAt('2026-11-23T08:00', hosting);

      expect(status).toBe(409);
      expect(body).toEqual({ error: { message: 'Bitte zuerst die offene Zeit vom 22.11.2026 abschliessen' } });
    });

    it('AK-14.4: meldet eine fehlende Beschreibung beim Feld, die laufende Zeit läuft weiter', async () => {
      await startAt('2026-11-23T08:00', website);

      const { status, body } = await startAt('2026-11-23T10:15', hosting, '');

      expect(status).toBe(400);
      expect(body.error).toEqual({ message: 'Beschreibung: 1 bis 200 Zeichen', field: 'description' });
      expect((await send('GET', '/running')).body.running.projectName).toBe('Website');
    });

    it('AK-14.5: verwirft die laufende Zeit unter einer Minute', async () => {
      await startAt('2026-11-23T10:15:10', website);

      const { body } = await startAt('2026-11-23T10:15:50', hosting);

      expect(body.message).toBe('Zeit unter einer Minute wurde verworfen, Hosting gestartet');
      expect(await dayEntries()).toEqual([
        { projectName: 'Hosting', startTime: '10:15', endTime: null, isRunning: true },
      ]);
    });

    it('A-24: lehnt den Start vor dem Ende eines erfassten Eintrags mit 409 ab', async () => {
      await send('POST', '', {
        projectId: website.id, description: 'Geplant',
        startDate: '2026-11-23', startTime: '14:00', endDate: '2026-11-23', endTime: '15:00',
      });

      const { status, body } = await startAt('2026-11-23T13:30', hosting);

      expect(status).toBe(409);
      expect(body.error.message).toBe('Ein anderer Eintrag endet erst am 23.11.2026 um 15:00. Bitte zuerst diesen Eintrag anpassen');
    });

    it.each([undefined, null, '1', 0, 1.5])('NFR-02: meldet die ungültige projectId %s mit 400', async (projectId) => {
      const { status, body } = await send('POST', '/start', { projectId, description: 'Analyse' });

      expect(status).toBe(400);
      expect(body.error).toEqual({ message: 'Bitte ein Projekt auswählen.', field: 'projectId' });
    });

    it('NFR-02: lehnt eine Anfrage ohne Objekt ab', async () => {
      expect((await send('POST', '/start', [])).status).toBe(400);
      expect((await send('POST', '/start')).status).toBe(400);
    });

    it('NFR-06: ein fremdes Projekt ergibt 404', async () => {
      const berta = await register('berta.muster');
      const foreign = await addProject(berta.userId, 'Fremd');

      expect((await startAt('2026-11-23T08:00', foreign)).status).toBe(404);
    });
  });

  describe('POST /stop (US-15)', () => {
    it('AK-15.1: stoppt um 09:30:59 mit Ende 09:30 und Dauer 1:30', async () => {
      const { body: { running } } = await startAt('2026-11-23T08:00', website);

      const stopped = await stopAt('2026-11-23T09:30:59');

      expect(stopped.status).toBe(200);
      expect(stopped.body).toEqual({
        message: 'Website gestoppt',
        stoppedEntry: { id: running.id, endDate: '2026-11-23', endTime: '09:30' },
      });
      const { body } = await send('GET', '/day?date=2026-11-23');
      expect(body.entries[0]).toMatchObject({ endTime: '09:30', durationMinutes: 90 });
      expect((await send('GET', '/running')).body).toEqual({ running: null });
    });

    it('FR-24: Gegeben eine Zeit läuft seit 23:00, wenn ich um 00:00:30 stoppe, dann nennt die Antwort das Ende am Folgetag', async () => {
      clock.setTo(at('2026-11-23T23:00'));
      // Neu anmelden, weil die Sitzung vom Morgen abgelaufen ist.
      anna = await register('anna.abends');
      const { body: { running } } = await startAt('2026-11-23T23:00', await addProject(anna.userId, 'Website'));

      const { body } = await stopAt('2026-11-24T00:00:30');

      expect(body.stoppedEntry).toEqual({ id: running.id, endDate: '2026-11-24', endTime: '00:00' });
      // Die Liste des neuen Tages enthält die Zeit nicht. Das Frontend braucht darum das Ende aus der Antwort.
      expect((await send('GET', '/day')).body).toMatchObject({ date: '2026-11-24', entries: [] });
    });

    it('AK-15.2: verwirft eine Zeit unter einer Minute', async () => {
      await startAt('2026-11-23T08:00:40', website);

      const { body } = await stopAt('2026-11-23T08:00:59');

      expect(body).toEqual({ message: 'Zeit unter einer Minute wurde verworfen', stoppedEntry: null });
      expect(await dayEntries()).toEqual([]);
    });

    it('AK-15.3: antwortet ohne laufende Zeit mit 409', async () => {
      const { status, body } = await send('POST', '/stop');

      expect(status).toBe(409);
      expect(body).toEqual({ error: { message: 'Es läuft keine Zeit' } });
    });

    it('AK-19.3: Nach dem Stoppen verschwindet der Hinweis auf die offene Zeit', async () => {
      await startAt('2026-11-22T17:00', website);
      clock.setTo(at('2026-11-23T08:00'));
      expect((await send('GET', '/open-reminder')).body.reminder).not.toBeNull();

      await stopAt('2026-11-23T08:00');

      expect((await send('GET', '/open-reminder')).body).toEqual({ reminder: null });
    });
  });

  describe('Zugriffsschutz (US-04, NFR-06)', () => {
    it.each([['GET', '/running'], ['POST', '/start'], ['POST', '/stop']])('%s %s antwortet ohne Anmeldung mit 401', async (method, path) => {
      expect((await send(method, path, undefined, null)).status).toBe(401);
    });

    it('ein anderer Benutzer sieht und stoppt die laufende Zeit nicht', async () => {
      await startAt('2026-11-23T08:00', website);
      const berta = await register('berta.muster');

      expect((await send('GET', '/running', undefined, berta.cookie)).body).toEqual({ running: null });
      expect((await send('POST', '/stop', undefined, berta.cookie)).status).toBe(409);
      expect((await send('GET', '/running')).body.running).not.toBeNull();
    });
  });

  describe('Gestoppte Zeit im offenen Formular speichern (A-26)', () => {
    /** Angaben des Formulars, das die Zeit noch für laufend hält. */
    const staleValues = () => ({
      projectId: website.id, description: 'Analyse geändert', startDate: '2026-11-23', startTime: '08:00',
      endDate: null, endTime: null, expectsRunning: true,
    });

    async function runningId() {
      const { body } = await startAt('2026-11-23T08:00', website);
      return body.running.id;
    }

    it('A-26: öffnet eine inzwischen gestoppte Zeit nicht wieder und ändert nichts', async () => {
      const id = await runningId();
      await stopAt('2026-11-23T09:30:59');

      const { status, body } = await send('PUT', `/${id}`, staleValues());

      expect(status).toBe(409);
      expect(body.error.message).toBe(
        'Die Zeit wurde inzwischen gestoppt. Bitte als Ende 23.11.2026 09:30 eintragen oder das Formular neu öffnen',
      );
      const { body: { entries } } = await send('GET', '/day?date=2026-11-23');
      expect(entries).toMatchObject([{ description: 'Analyse', endTime: '09:30', isRunning: false }]);
    });

    it('A-26: gilt auch, wenn der Start einer anderen Zeit sie gestoppt hat', async () => {
      const id = await runningId();
      await startAt('2026-11-23T10:15', hosting);
      await stopAt('2026-11-23T11:00');

      expect((await send('PUT', `/${id}`, staleValues())).body.error.message).toContain('23.11.2026 10:15');
    });

    it('A-26: speichert mit eingetragenem Ende', async () => {
      const id = await runningId();
      await stopAt('2026-11-23T09:30');

      const { status } = await send('PUT', `/${id}`, { ...staleValues(), endDate: '2026-11-23', endTime: '09:30' });

      expect(status).toBe(200);
    });

    it('US-17: ändert eine Zeit, die wirklich noch läuft', async () => {
      const id = await runningId();
      clock.setTo(at('2026-11-23T09:00'));

      expect((await send('PUT', `/${id}`, staleValues())).status).toBe(200);
      expect((await send('GET', '/running')).body.running.description).toBe('Analyse geändert');
    });

    it('A-21: öffnet eine gestoppte Zeit weiterhin bewusst, ohne expectsRunning', async () => {
      const id = await runningId();
      await stopAt('2026-11-23T09:30');

      const { status } = await send('PUT', `/${id}`, { ...staleValues(), expectsRunning: undefined });

      expect(status).toBe(200);
      expect((await send('GET', '/running')).body.running.id).toBe(id);
    });

    it('NFR-02: lehnt ein ungültiges expectsRunning ab', async () => {
      const id = await runningId();

      const { status, body } = await send('PUT', `/${id}`, { ...staleValues(), expectsRunning: 'ja' });

      expect(status).toBe(400);
      expect(body.error.field).toBe('expectsRunning');
    });
  });
});
