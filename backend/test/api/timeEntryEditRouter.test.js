import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAppForTests } from '../support/createAppForTests.js';
import { startServer } from '../support/startServer.js';
import { FixedClock } from '../support/FixedClock.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { createCustomer } from '../../src/domain/customer/customerTypes.js';
import { Project } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../src/domain/timeEntries/TimeRange.js';

const DAY = '2026-11-23';
const NEXT_DAY = '2026-11-24';
const FR_22_MESSAGE = 'Es läuft eine Zeit seit 08:00. Ein Eintrag darf nicht später beginnen';

/** Angaben einer laufenden Zeit: Datum und Uhrzeit des Endes fehlen (A-21). */
const OPEN_END = Object.freeze({ endDate: null, endTime: null });

/** Integrationstests über die ganze App: Anmeldung, Router, Services und Repository im Speicher. */
describe('Zeiten-API: erfassen, bearbeiten, löschen (#62, #63)', () => {
  let server;
  let repositories;
  let clock;
  let anna;
  let website;
  let hosting;

  beforeEach(async () => {
    repositories = new InMemoryRepositories();
    clock = new FixedClock(`${NEXT_DAY}T20:00:00+01:00`);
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

  async function send(method, path, body, cookie = anna.cookie) {
    const headers = { 'Content-Type': 'application/json' };
    if (cookie !== null) headers.Cookie = cookie;
    const options = { method, headers };
    if (body !== undefined) options.body = JSON.stringify(body);
    const response = await fetch(`${server.baseUrl}/api/time-entries${path}`, options);
    const text = await response.text();
    let responseBody = null;
    if (text !== '') responseBody = JSON.parse(text);
    return { status: response.status, body: responseBody };
  }

  const values = (startTime, endTime, fields = {}) => ({
    projectId: website.id, description: 'Umsetzung',
    startDate: DAY, startTime, endDate: DAY, endTime, ...fields,
  });

  async function store(startTime, endTime, fields) {
    const { status, body } = await send('POST', '', values(startTime, endTime, fields));
    expect(status).toBe(201);
    return body.entry;
  }

  /** Es gibt noch keinen Endpunkt zum Starten (US-14). Die laufende Zeit entsteht darum im Repository. */
  async function startAt(time) {
    const { entry } = await repositories.timeEntries.add(new TimeEntry({
      userId: anna.userId, projectId: website.id, description: 'Laufend',
      range: new TimeRange(new Date(`${DAY}T${time}:00+01:00`)),
    }));
    return entry;
  }

  async function closeProject(project) {
    await repositories.projects.close(project);
  }

  async function dayTimes() {
    const { body } = await send('GET', `/day?date=${DAY}`);
    return body.entries.map(({ startTime, endTime }) => `${startTime}–${endTime ?? 'läuft'}`);
  }

  describe('POST /api/time-entries (US-16)', () => {
    it('AK-16.1: speichert 13:00–15:15 und zeigt ihn in der Tagesliste mit 2:15', async () => {
      const { status, body } = await send('POST', '', values('13:00', '15:15'));

      expect(status).toBe(201);
      expect(body).toEqual({
        entry: {
          id: expect.any(Number), projectId: website.id, description: 'Umsetzung',
          startDate: DAY, startTime: '13:00', endDate: DAY, endTime: '15:15',
        },
        corrections: [],
      });
      const list = await send('GET', `/day?date=${DAY}`);
      expect(list.body.entries[0].durationMinutes).toBe(135);
    });

    it.each([
      ['AK-16.2', '13:00', { endTime: '12:00' }, 'Ende muss nach dem Beginn liegen'],
      ['AK-16.3', '08:00', { endDate: NEXT_DAY, endTime: '08:01' }, 'Ein Eintrag darf höchstens 24 Stunden dauern'],
      ['AK-16.5 / FR-19', '13:00', { endTime: '13:00' }, 'Ende muss nach dem Beginn liegen'],
    ])('%s: speichert eine ungültige Zeitspanne nicht', async (id, startTime, end, message) => {
      const { status, body } = await send('POST', '', values(startTime, null, end));

      expect(status).toBe(400);
      expect(body.error).toEqual({ message, field: 'end' });
      expect(await dayTimes()).toEqual([]);
    });

    it('AK-16.4: speichert einen Eintrag über Mitternacht', async () => {
      const entry = await store('22:00', '02:00', { endDate: NEXT_DAY });
      expect([entry.startDate, entry.endDate, entry.endTime]).toEqual([DAY, NEXT_DAY, '02:00']);
    });

    it('AK-16.6 / AK-16.8 / FR-22: lehnt einen Beginn nach der laufenden Zeit ab', async () => {
      await startAt('08:00');
      const sameDay = await send('POST', '', values('13:00', '15:00'));
      const nextDay = await send('POST', '', values('09:00', '10:00', { startDate: NEXT_DAY, endDate: NEXT_DAY }));

      expect([sameDay.status, nextDay.status]).toEqual([409, 409]);
      expect(sameDay.body).toEqual({ error: { message: FR_22_MESSAGE } });
      expect(nextDay.body).toEqual(sameDay.body);
    });

    it('AK-16.7: speichert einen Eintrag vor der laufenden Zeit', async () => {
      await startAt('08:00');
      await store('06:00', '07:30');
      expect(await dayTimes()).toEqual(['06:00–07:30', '08:00–läuft']);
    });

    it('A-21: speichert eine Zeit ohne Ende als laufende Zeit', async () => {
      await store('06:00', '07:30');
      const entry = await store('08:00', null, OPEN_END);

      expect(entry).toMatchObject({ startTime: '08:00', endDate: null, endTime: null });
      expect(await dayTimes()).toEqual(['06:00–07:30', '08:00–läuft']);
    });

    it.each(['07:00', '08:00', '09:00'])('A-21 / FR-20: lehnt eine zweite laufende Zeit ab %s ab', async (startTime) => {
      await startAt('08:00');
      const { status, body } = await send('POST', '', values(startTime, null, OPEN_END));

      expect(status).toBe(409);
      expect(body).toEqual({ error: { message: 'Bitte zuerst die laufende Zeit stoppen' } });
      expect(await dayTimes()).toEqual(['08:00–läuft']);
    });

    it('A-21 / FR-22: lehnt eine laufende Zeit ab, wenn ein geplanter Eintrag später beginnt', async () => {
      clock.setTo(`${DAY}T11:00:00+01:00`);
      await store('13:00', '15:00');
      const { status, body } = await send('POST', '', values('08:00', null, OPEN_END));

      expect(status).toBe(409);
      expect(body.error.message).toBe('Die Zeit braucht ein Ende, weil der Eintrag 13:00–15:00 in der Zukunft endet.');
      expect(await dayTimes()).toEqual(['13:00–15:00']);
    });

    it('A-20 / A-21: lehnt eine laufende Zeit mit Beginn in der Zukunft ab', async () => {
      clock.setTo(`${DAY}T11:00:00+01:00`);
      const { status, body } = await send('POST', '', values('11:01', null, OPEN_END));

      expect(status).toBe(400);
      expect(body.error.field).toBe('start');
      expect(await dayTimes()).toEqual([]);
    });

    it('A-21 / AK-20.1: schlägt auch bei einer laufenden Zeit die Korrektur vor', async () => {
      await store('08:00', '09:30');
      const { status, body } = await send('POST', '', values('09:00', null, OPEN_END));

      expect(status).toBe(409);
      expect(body.error.details.corrections[0].description).toBe('08:00–09:30 wird auf 08:00–09:00 gekürzt');
    });

    it('A-21 / AK-20.2: schlägt vor, einen Eintrag zu löschen, der ganz in der laufenden Zeit liegt', async () => {
      await store('13:00', '15:00');
      const { status, body } = await send('POST', '', values('08:00', null, OPEN_END));

      expect(status).toBe(409);
      expect(body.error.details.corrections[0].description).toBe('13:00–15:00 wird gelöscht');
    });

    it('A-22: behält Zeilenumbrüche in der Beschreibung', async () => {
      const entry = await store('13:00', '15:00', { description: 'Analyse\nUmsetzung' });
      expect(entry.description).toBe('Analyse\nUmsetzung');
    });

    it.each([
      ['description', { description: ' ' }],
      ['projectId', { projectId: 'Website' }],
      ['projectId', { projectId: undefined }],
      ['startDate', { startDate: '23.11.2026' }],
      ['startTime', { startTime: '9 Uhr' }],
      ['endTime', { endTime: '25:00' }],
      ['endTime', { endTime: null }],
      ['confirmedFingerprint', { confirmedFingerprint: 1 }],
    ])('NFR-02: meldet ein ungültiges Feld %s mit 400', async (field, fields) => {
      const { status, body } = await send('POST', '', values('13:00', '15:00', fields));
      expect(status).toBe(400);
      expect(body.error.field).toBe(field);
    });

    it('NFR-02: lehnt eine Anfrage ohne Objekt ab', async () => {
      expect((await send('POST', '', [])).status).toBe(400);
      expect((await send('POST', '')).status).toBe(400);
    });

    it('NFR-06: ein fremdes Projekt ergibt 404', async () => {
      const berta = await register('berta.muster');
      const foreign = await addProject(berta.userId, 'Fremd');
      const { status, body } = await send('POST', '', values('13:00', '15:00', { projectId: foreign.id }));
      expect(status).toBe(404);
      expect(body.error.message).toBe('Projekt nicht gefunden.');
    });

    it('FR-16: ein abgeschlossenes Projekt ergibt 409 ohne Korrekturvorschlag', async () => {
      await store('08:00', '09:30');
      await closeProject(hosting);
      const { status, body } = await send('POST', '', values('09:00', '10:00', { projectId: hosting.id }));
      expect(status).toBe(409);
      expect(body).toEqual({ error: { message: 'Auf abgeschlossene Projekte kann keine Zeit erfasst werden.' } });
    });
  });

  describe('Überschneidungen (US-20, US-21, US-22), bearbeitete Zeit 09:00–10:00', () => {
    it.each([
      ['AK-20.1 (Fall A)', '08:00', '09:30', 'trimEnd', '08:00–09:30 wird auf 08:00–09:00 gekürzt', ['08:00–09:00', '09:00–10:00']],
      ['AK-20.2 (Fall B)', '09:15', '09:45', 'delete', '09:15–09:45 wird gelöscht', ['09:00–10:00']],
      ['AK-20.3 (Fall C)', '09:30', '11:00', 'moveStart', '09:30–11:00 beginnt neu um 10:00', ['09:00–10:00', '10:00–11:00']],
      ['AK-20.4 / AK-21.5 (Fall D)', '08:00', '12:00', 'split', '08:00–12:00 wird aufgeteilt in 08:00–09:00 und 10:00–12:00', ['08:00–09:00', '09:00–10:00', '10:00–12:00']],
      ['AK-20.11 (Grenzfall)', '08:00', '10:00', 'trimEnd', '08:00–10:00 wird auf 08:00–09:00 gekürzt', ['08:00–09:00', '09:00–10:00']],
    ])('%s: schlägt vor und speichert erst nach der Bestätigung', async (id, start, end, kind, description, after) => {
      const other = await store(start, end);

      const proposed = await send('POST', '', values('09:00', '10:00'));
      expect(proposed.status).toBe(409);
      expect(proposed.body.error.message).toBe('Die Zeit überschneidet sich mit anderen Einträgen. Bitte die Korrekturen bestätigen.');
      expect(proposed.body.error.details).toEqual({
        corrections: [{ kind, entryId: other.id, description }], fingerprint: expect.any(String),
      });
      expect(await dayTimes()).toEqual([`${start}–${end}`]);

      const { fingerprint } = proposed.body.error.details;
      const saved = await send('POST', '', values('09:00', '10:00', { confirmedFingerprint: fingerprint }));
      expect(saved.status).toBe(201);
      expect(saved.body.corrections).toEqual([description]);
      expect(await dayTimes()).toEqual(after);
    });

    it('AK-20.8: behandelt die laufende Zeit seit 09:30 um 09:45 als Fall B', async () => {
      await startAt('09:30');
      clock.setTo(`${DAY}T09:45:00+01:00`);
      const { body } = await send('POST', '', values('09:00', '10:00'));
      expect(body.error.details.corrections[0].description).toBe('09:30–läuft wird gelöscht');
    });

    it('AK-20.8 / FR-29: schlägt auch bei einer Zeit aus dieser Minute vor, sie zu löschen', async () => {
      clock.setTo(`${DAY}T10:00:00+01:00`);
      await startAt('10:00');
      const proposed = await send('POST', '', values('09:00', '12:00'));
      expect(proposed.status).toBe(409);
      expect(proposed.body.error.details.corrections[0].description).toBe('10:00–läuft wird gelöscht');
      expect(await dayTimes()).toEqual(['10:00–läuft']);

      const { fingerprint } = proposed.body.error.details;
      clock.setTo(`${DAY}T10:01:00+01:00`);
      const saved = await send('POST', '', values('09:00', '12:00', { confirmedFingerprint: fingerprint }));
      expect(saved.status).toBe(201);
      expect(await dayTimes()).toEqual(['09:00–12:00']);
    });

    it('AK-20.10: lehnt ab ohne Korrekturvorschlag, wenn eine Zeit seit 08:00 läuft', async () => {
      await startAt('08:00');
      const { status, body } = await send('POST', '', values('09:00', '10:00'));
      expect(status).toBe(409);
      expect(body).toEqual({ error: { message: FR_22_MESSAGE } });
    });

    it('AK-21.4: zeigt den neuen Vorschlag, wenn sich ein anderer Eintrag geändert hat', async () => {
      const other = await store('08:00', '09:30');
      const { fingerprint } = (await send('POST', '', values('09:00', '10:00'))).body.error.details;
      await send('PUT', `/${other.id}`, values('08:00', '09:45'));

      const { status, body } = await send('POST', '', values('09:00', '10:00', { confirmedFingerprint: fingerprint }));

      expect(status).toBe(409);
      expect(body.error.message).toBe('Der Korrekturvorschlag ist nicht mehr aktuell. Bitte den neuen Vorschlag prüfen.');
      expect(body.error.details.corrections[0].description).toBe('08:00–09:45 wird auf 08:00–09:00 gekürzt');
      expect(await dayTimes()).toEqual(['08:00–09:45']);
    });

    it('AK-22.1 / AK-22.2 / FR-34: lehnt ab, wenn ein abgeschlossenes Projekt betroffen wäre', async () => {
      await store('08:00', '09:30', { projectId: hosting.id });
      await closeProject(hosting);
      const { status, body } = await send('POST', '', values('09:00', '10:00'));
      expect(status).toBe(409);
      expect(body.error.message).toContain('08:00–09:30');
      expect(body.error.details).toBeUndefined();
    });
  });

  describe('PUT /api/time-entries/:id (US-17)', () => {
    it('AK-17.1: ändert das Ende auf 15:30', async () => {
      const entry = await store('13:00', '15:00');
      const { status, body } = await send('PUT', `/${entry.id}`, values('13:00', '15:30'));
      expect(status).toBe(200);
      expect(body.entry).toEqual({ ...entry, endTime: '15:30' });
      expect(await dayTimes()).toEqual(['13:00–15:30']);
    });

    it('AK-17.2: ändert Projekt und Beschreibung', async () => {
      const entry = await store('13:00', '15:00');
      const { body } = await send('PUT', `/${entry.id}`, values('13:00', '15:00', { projectId: hosting.id, description: 'Server' }));
      expect([body.entry.projectId, body.entry.description]).toEqual([hosting.id, 'Server']);
    });

    it('AK-17.3 / FR-16: lehnt einen Eintrag eines abgeschlossenen Projekts ab, auch beim Verschieben', async () => {
      const entry = await store('13:00', '15:00', { projectId: hosting.id });
      await closeProject(hosting);
      const { status, body } = await send('PUT', `/${entry.id}`, values('13:00', '15:30'));
      expect(status).toBe(409);
      expect(body.error.message).toBe('Zeiten eines abgeschlossenen Projekts lassen sich nicht verändern.');
    });

    it('AK-17.4: schlägt bei einer Überschneidung Korrekturen vor und speichert sie nach der Bestätigung', async () => {
      await store('08:00', '09:30');
      const entry = await store('13:00', '14:00');
      const proposed = await send('PUT', `/${entry.id}`, values('09:00', '10:00'));
      expect(proposed.status).toBe(409);

      const { fingerprint } = proposed.body.error.details;
      const saved = await send('PUT', `/${entry.id}`, values('09:00', '10:00', { confirmedFingerprint: fingerprint }));
      expect(saved.status).toBe(200);
      expect(saved.body.entry.id).toBe(entry.id);
      expect(await dayTimes()).toEqual(['08:00–09:00', '09:00–10:00']);
    });

    it('AK-17.5 / FR-22: lehnt einen Beginn nach der laufenden Zeit ab', async () => {
      const entry = await store('06:00', '07:00');
      await startAt('08:00');
      const { status, body } = await send('PUT', `/${entry.id}`, values('08:30', '09:00'));
      expect(status).toBe(409);
      expect(body.error.message).toBe(FR_22_MESSAGE);
    });

    it('US-17 / FR-21: ändert eine laufende Zeit, schliesst sie mit Ende ab und öffnet sie ohne Ende wieder (A-21)', async () => {
      const running = await startAt('08:00');
      const changed = await send('PUT', `/${running.id}`, values('07:30', null, OPEN_END));
      expect(changed.body.entry).toMatchObject({ startTime: '07:30', endDate: null, endTime: null });

      await send('PUT', `/${running.id}`, values('07:30', '12:00'));
      expect(await dayTimes()).toEqual(['07:30–12:00']);

      const reopened = await send('PUT', `/${running.id}`, values('07:30', null, OPEN_END));
      expect(reopened.status).toBe(200);
      expect(await dayTimes()).toEqual(['07:30–läuft']);
    });

    it('A-21 / FR-20: öffnet einen beendeten Eintrag nicht, wenn schon eine Zeit läuft', async () => {
      const finished = await store('06:00', '07:00');
      await startAt('08:00');
      const { status, body } = await send('PUT', `/${finished.id}`, values('06:00', null, OPEN_END));

      expect(status).toBe(409);
      expect(body.error.message).toBe('Bitte zuerst die laufende Zeit stoppen');
      expect(await dayTimes()).toEqual(['06:00–07:00', '08:00–läuft']);
    });

    it('A-21 / FR-22: lehnt eine laufende Zeit ab dieser Minute ab, wenn ein Eintrag erst später endet', async () => {
      clock.setTo(`${DAY}T10:00:00+01:00`);
      await store('08:00', '12:00');
      const { status, body } = await send('POST', '', values('10:00', null, OPEN_END));

      expect(status).toBe(409);
      expect(body.error.message).toBe('Die Zeit braucht ein Ende, weil der Eintrag 08:00–12:00 in der Zukunft endet.');
      expect(await dayTimes()).toEqual(['08:00–12:00']);
    });

    it('A-21 / FR-22: öffnet eine beendete Zeit nicht, wenn morgen schon ein Eintrag geplant ist', async () => {
      clock.setTo(`${DAY}T11:57:00+01:00`);
      const today = await store('07:00', '12:00');
      await store('07:00', '12:00', { startDate: NEXT_DAY, endDate: NEXT_DAY });
      const { status, body } = await send('PUT', `/${today.id}`, values('07:00', null, OPEN_END));

      expect(status).toBe(409);
      expect(body.error.message)
        .toBe('Die Zeit braucht ein Ende, weil der Eintrag 24.11.2026 07:00–24.11.2026 12:00 in der Zukunft endet.');
      expect(await dayTimes()).toEqual(['07:00–12:00']);
    });

    it('US-17 / A-20: lehnt einen Beginn in der Zukunft bei einer laufenden Zeit mit 400 ab', async () => {
      const running = await startAt('08:00');
      clock.setTo(`${DAY}T11:00:00+01:00`);
      const { status, body } = await send('PUT', `/${running.id}`, values('13:00', null, OPEN_END));

      expect(status).toBe(400);
      expect(body.error).toEqual({
        message: 'Der Beginn einer laufenden Zeit darf nicht in der Zukunft liegen.', field: 'start',
      });
      expect(await dayTimes()).toEqual(['08:00–läuft']);
    });
  });

  describe('DELETE /api/time-entries/:id (US-18)', () => {
    it('AK-18.1: entfernt den Eintrag aus der Tagesliste', async () => {
      const entry = await store('13:00', '15:00');
      expect(await send('DELETE', `/${entry.id}`)).toEqual({ status: 204, body: null });
      expect(await dayTimes()).toEqual([]);
    });

    it('AK-18.3 / FR-16: lehnt einen Eintrag eines abgeschlossenen Projekts ab', async () => {
      const entry = await store('13:00', '15:00', { projectId: hosting.id });
      await closeProject(hosting);
      expect((await send('DELETE', `/${entry.id}`)).status).toBe(409);
      expect(await dayTimes()).toEqual(['13:00–15:00']);
    });
  });

  describe('Zugriffsschutz (US-04, NFR-06)', () => {
    it.each([['POST', ''], ['PUT', '/1'], ['DELETE', '/1']])('%s antwortet ohne Anmeldung mit 401', async (method, path) => {
      expect((await send(method, path, undefined, null)).status).toBe(401);
    });

    it('fremde, unbekannte und ungültige IDs ergeben 404', async () => {
      const entry = await store('13:00', '15:00');
      const berta = await register('berta.muster');
      const project = await addProject(berta.userId, 'Fremd');
      const own = values('13:00', '15:00', { projectId: project.id });

      expect((await send('PUT', `/${entry.id}`, own, berta.cookie)).status).toBe(404);
      expect((await send('DELETE', `/${entry.id}`, undefined, berta.cookie)).status).toBe(404);
      for (const id of ['999', 'abc', '0', '99999999999999999999']) {
        expect((await send('PUT', `/${id}`, values('13:00', '15:00'))).status).toBe(404);
        expect((await send('DELETE', `/${id}`)).status).toBe(404);
      }
      expect(await dayTimes()).toEqual(['13:00–15:00']);
    });
  });
});
