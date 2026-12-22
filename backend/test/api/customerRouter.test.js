import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAppForTests } from '../support/createAppForTests.js';
import { startServer } from '../support/startServer.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { Project } from '../../src/domain/projects/Project.js';

/** Eingaben aus AK-05.1. */
const MUSTER_AG = Object.freeze({
  type: 'company',
  companyName: 'Muster AG',
  street: 'Bahnhofstrasse 1',
  zip: '6003',
  city: 'Luzern',
  country: 'Schweiz',
});

/** Eingaben aus AK-06.1 mit einer gültigen Adresse. */
const HANS_MEIER = Object.freeze({
  type: 'private',
  firstName: 'Hans',
  lastName: 'Meier',
  street: 'Seestrasse 5',
  zip: '6300',
  city: 'Zug',
  country: 'Schweiz',
});

const PASSWORD = 'kaffeetasseblau';

/**
 * Integrationstests über die ganze App: Anmeldung per Cookie, Router, Service und Repository im Speicher.
 * Sie decken pro schreibendem Endpoint mindestens einen Fehlerfall ab (NFR-02) und den Zugriffsschutz (NFR-06).
 */
describe('Kunden-API', () => {
  let server;
  let repositories;
  let cookie;

  beforeEach(async () => {
    repositories = new InMemoryRepositories();
    server = await startServer(createAppForTests({ repositories }));
    cookie = await register('anna.muster');
  });

  afterEach(() => server.close());

  /** Registriert ein Konto und liefert das Cookie der Sitzung, zum Beispiel "session=eyJ...". */
  async function register(username) {
    const response = await fetch(`${server.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password: PASSWORD }),
    });
    return response.headers.get('set-cookie').split(';')[0];
  }

  /** Anfrage an /api/customers. Ohne sessionCookie ist niemand angemeldet. */
  function request(method, path, { body, sessionCookie = cookie } = {}) {
    const headers = {};
    if (sessionCookie) {
      headers.Cookie = sessionCookie;
    }
    const options = { method, headers };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    return fetch(`${server.baseUrl}/api/customers${path}`, options);
  }

  async function createCustomer(values, sessionCookie = cookie) {
    const response = await request('POST', '', { body: values, sessionCookie });
    return response.json();
  }

  async function listCustomers(sessionCookie = cookie) {
    const response = await request('GET', '', { sessionCookie });
    return response.json();
  }

  describe('Zugriffsschutz (US-04, NFR-06)', () => {
    it.each([
      ['GET', '', undefined],
      ['POST', '', MUSTER_AG],
      ['PUT', '/1', MUSTER_AG],
      ['DELETE', '/1', undefined],
    ])('%s /api/customers%s antwortet ohne Anmeldung mit 401', async (method, path, body) => {
      const response = await request(method, path, { body, sessionCookie: null });

      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: { message: 'Bitte zuerst anmelden.' } });
    });

    it('FR-01: zeigt einem anderen Benutzer die Kunden nicht', async () => {
      await createCustomer(MUSTER_AG);
      const otherCookie = await register('max.muster');

      expect(await listCustomers(otherCookie)).toEqual([]);
    });

    it('NFR-06: ein fremder Kunde ergibt beim Ändern 404 und bleibt unverändert', async () => {
      const muster = await createCustomer(MUSTER_AG);
      const otherCookie = await register('max.muster');

      const response = await request('PUT', `/${muster.id}`, {
        body: { ...MUSTER_AG, city: 'Zug', zip: '6300' },
        sessionCookie: otherCookie,
      });

      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: { message: 'Kunde nicht gefunden.' } });
      expect((await listCustomers())[0].city).toBe('Luzern');
    });

    it('NFR-06: ein fremder Kunde ergibt beim Löschen 404 und bleibt erhalten', async () => {
      const muster = await createCustomer(MUSTER_AG);
      const otherCookie = await register('max.muster');

      const response = await request('DELETE', `/${muster.id}`, { sessionCookie: otherCookie });

      expect(response.status).toBe(404);
      expect(await listCustomers()).toHaveLength(1);
    });

    it.each(['abc', '0', '01', '1.5', '99999999999999999999'])('NFR-06: die ID "%s" ergibt 404', async (id) => {
      const response = await request('DELETE', `/${id}`);

      expect(response.status).toBe(404);
    });
  });

  describe('POST /api/customers (US-05, US-06)', () => {
    it('AK-05.1: erfasst "Muster AG" mit 201 und Anzeigename', async () => {
      const response = await request('POST', '', { body: MUSTER_AG });

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({
        id: expect.any(Number),
        type: 'company',
        companyName: 'Muster AG',
        contactPerson: '',
        uidNumber: '',
        street: 'Bahnhofstrasse 1',
        zip: '6003',
        city: 'Luzern',
        country: 'Schweiz',
        displayName: 'Muster AG',
      });
    });

    it('AK-05.2: speichert ohne Firmennamen nicht, 400 beim Feld companyName', async () => {
      const response = await request('POST', '', { body: { ...MUSTER_AG, companyName: '' } });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: { message: 'Bitte einen Firmennamen eingeben.', field: 'companyName' },
      });
      expect(await listCustomers()).toEqual([]);
    });

    it('AK-05.3: meldet bei "Schweiz" und PLZ "600" "PLZ muss 4 Ziffern haben"', async () => {
      const response = await request('POST', '', { body: { ...MUSTER_AG, zip: '600' } });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: { message: 'PLZ muss 4 Ziffern haben', field: 'zip' } });
    });

    it('A-10: verlangt auch beim Erfassen das Land, 400 beim Feld country', async () => {
      const withoutCountry = { ...MUSTER_AG };
      delete withoutCountry.country;

      const response = await request('POST', '', { body: withoutCountry });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: { message: 'Bitte ein Land eingeben.', field: 'country' } });
      expect(await listCustomers()).toEqual([]);
    });

    it('AK-05.4: speichert ohne Kontaktperson und UID-Nummer', async () => {
      const response = await request('POST', '', { body: MUSTER_AG });

      expect(response.status).toBe(201);
    });

    it('AK-06.1: erfasst "Hans Meier" und zeigt ihn als "Meier Hans"', async () => {
      const response = await request('POST', '', { body: HANS_MEIER });

      expect(response.status).toBe(201);
      expect((await response.json()).displayName).toBe('Meier Hans');
    });

    it('AK-06.2: speichert ohne Nachnamen nicht, 400 beim Feld lastName', async () => {
      const response = await request('POST', '', { body: { ...HANS_MEIER, lastName: '' } });

      expect(response.status).toBe(400);
      expect((await response.json()).error.field).toBe('lastName');
    });

    it('A-15: lehnt einen Firmennamen mit 101 Zeichen mit 400 ab und speichert nichts', async () => {
      const response = await request('POST', '', { body: { ...MUSTER_AG, companyName: 'A'.repeat(101) } });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: { message: 'Bitte höchstens 100 Zeichen eingeben.', field: 'companyName' },
      });
      expect(await listCustomers()).toEqual([]);
    });

    it('A-15: speichert einen Firmennamen mit genau 100 Zeichen', async () => {
      const response = await request('POST', '', { body: { ...MUSTER_AG, companyName: 'A'.repeat(100) } });

      expect(response.status).toBe(201);
    });

    it('NFR-02: lehnt eine unbekannte Art mit 400 beim Feld type ab', async () => {
      const response = await request('POST', '', { body: { ...MUSTER_AG, type: 'verein' } });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: { message: 'Bitte Firma oder Privatperson wählen.', field: 'type' },
      });
    });

    it('NFR-02: lehnt eine Liste als Inhalt mit 400 ab', async () => {
      const response = await request('POST', '', { body: [] });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: { message: 'Bitte gültige Kundendaten senden.' } });
    });

    it.each([
      ['null', null],
      ['einen Text', 'Muster AG'],
    ])('NFR-02: lehnt %s als Inhalt mit 400 ab, schon beim Lesen des JSON', async (name, body) => {
      const response = await request('POST', '', { body });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: { message: 'Der Inhalt der Anfrage ist kein gültiges JSON.' } });
    });

    it('NFR-02: lehnt eine Anfrage ohne Inhalt mit 400 ab', async () => {
      const response = await request('POST', '');

      expect(response.status).toBe(400);
    });

    it('gibt die ID des Benutzers nicht heraus', async () => {
      const created = await createCustomer(MUSTER_AG);

      expect(created).not.toHaveProperty('userId');
    });
  });

  describe('GET /api/customers (US-08)', () => {
    it('AK-08.1: zeigt Anzeigename, Ort und Anzahl Projekte', async () => {
      const muster = await createCustomer(MUSTER_AG);
      await addProject(muster.id);
      await addProject(muster.id);

      const [entry] = await listCustomers();

      expect(entry).toMatchObject({ id: muster.id, displayName: 'Muster AG', city: 'Luzern', projectCount: 2 });
    });

    it('AK-08.2: sortiert alphabetisch nach Anzeigename', async () => {
      await createCustomer(MUSTER_AG);
      await createCustomer(HANS_MEIER);

      const entries = await listCustomers();

      expect(entries.map((entry) => entry.displayName)).toEqual(['Meier Hans', 'Muster AG']);
    });

    it('AK-08.3: liefert eine leere Liste, wenn es noch keine Kunden gibt', async () => {
      const response = await request('GET', '');

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual([]);
    });
  });

  describe('PUT /api/customers/:id (US-07)', () => {
    it('AK-07.1: ändert Ort und PLZ, die Liste zeigt "Zug"', async () => {
      const muster = await createCustomer(MUSTER_AG);

      const response = await request('PUT', `/${muster.id}`, { body: { ...MUSTER_AG, zip: '6300', city: 'Zug' } });

      expect(response.status).toBe(200);
      expect((await response.json()).city).toBe('Zug');
      expect((await listCustomers())[0].city).toBe('Zug');
    });

    it('AK-07.2: speichert ein geleertes Pflichtfeld nicht, die bisherigen Daten bleiben', async () => {
      const muster = await createCustomer(MUSTER_AG);

      const response = await request('PUT', `/${muster.id}`, { body: { ...MUSTER_AG, city: '' } });

      expect(response.status).toBe(400);
      expect((await response.json()).error.field).toBe('city');
      expect((await listCustomers())[0].city).toBe('Luzern');
    });

    it('A-10: verlangt beim Bearbeiten das Land, 400 beim Feld country', async () => {
      const wien = await createCustomer({ ...MUSTER_AG, zip: '1234', city: 'Wien', country: 'Österreich' });
      const withoutCountry = { ...MUSTER_AG, zip: '1234', city: 'Wien' };
      delete withoutCountry.country;

      const response = await request('PUT', `/${wien.id}`, { body: withoutCountry });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: { message: 'Bitte ein Land eingeben.', field: 'country' } });
      expect((await listCustomers())[0].country).toBe('Österreich');
    });

    it('AK-07.3: lehnt eine andere Art mit 409 ab', async () => {
      const muster = await createCustomer(MUSTER_AG);

      const response = await request('PUT', `/${muster.id}`, { body: HANS_MEIER });

      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ error: { message: 'Die Art des Kunden lässt sich nicht ändern.' } });
      expect((await listCustomers())[0].type).toBe('company');
    });

    it('NFR-02: lehnt eine Liste als Inhalt mit 400 ab', async () => {
      const muster = await createCustomer(MUSTER_AG);

      const response = await request('PUT', `/${muster.id}`, { body: [] });

      expect(response.status).toBe(400);
    });

    it('NFR-06: ein unbekannter Kunde ergibt 404', async () => {
      const response = await request('PUT', '/999', { body: MUSTER_AG });

      expect(response.status).toBe(404);
    });
  });

  describe('DELETE /api/customers/:id (US-09)', () => {
    it('AK-09.1: löscht einen Kunden ohne Projekte mit 204', async () => {
      const muster = await createCustomer(MUSTER_AG);

      const response = await request('DELETE', `/${muster.id}`);

      expect(response.status).toBe(204);
      expect(await listCustomers()).toEqual([]);
    });

    it('AK-09.2: lehnt einen Kunden mit einem Projekt mit 409 ab', async () => {
      const muster = await createCustomer(MUSTER_AG);
      await addProject(muster.id);

      const response = await request('DELETE', `/${muster.id}`);

      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({
        error: { message: 'Kunde hat noch Projekte und kann nicht gelöscht werden' },
      });
      expect(await listCustomers()).toHaveLength(1);
    });
  });

  /** ID des angemeldeten Benutzers, damit ein Test ihm Projekte zuordnen kann. */
  async function me() {
    const response = await fetch(`${server.baseUrl}/api/auth/me`, { headers: { Cookie: cookie } });
    return (await response.json()).id;
  }

  async function addProject(customerId) {
    await repositories.projects.add(new Project({
      userId: await me(), customerId, name: 'Website', targetHours: 40,
    }));
  }
});
