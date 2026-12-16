import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAppForTests } from '../support/createAppForTests.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { FixedClock } from '../support/FixedClock.js';
import { Username } from '../../src/domain/user/Username.js';
import { startServer } from '../support/startServer.js';

/** Datenablage, die nie erreichbar ist. Zeigt, dass createApp die übergebene verwendet. */
class UnavailableRepositories extends InMemoryRepositories {
  async isAvailable() {
    return false;
  }
}

describe('App', () => {
  let server;

  beforeAll(async () => {
    const clock = new FixedClock('2026-12-01T10:00:00Z');
    server = await startServer(createAppForTests({ clock }));
  });

  afterAll(() => server.close());

  function post(path, body, cookie) {
    const headers = { 'Content-Type': 'application/json' };
    if (cookie) {
      headers.Cookie = cookie;
    }
    return fetch(`${server.baseUrl}/api/auth${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  }

  /** Liefert zum Beispiel "session=eyJhbGci..." für den Header Cookie der nächsten Anfrage. */
  function sessionCookieFrom(response) {
    return response.headers.get('set-cookie').split(';')[0];
  }

  it('verwendet die übergebene Clock statt der Systemzeit', async () => {
    const response = await fetch(`${server.baseUrl}/api/health`);

    expect(await response.json()).toMatchObject({ status: 'ok', time: '2026-12-01T10:00:00.000Z' });
  });

  it('verwendet ohne Angabe die Datenablage im Speicher, damit Tests keine Datenbank brauchen', async () => {
    const response = await fetch(`${server.baseUrl}/api/health`);

    expect(await response.json()).toMatchObject({ database: 'ok' });
  });

  it('verwendet die übergebene Datenablage', async () => {
    const repositories = new UnavailableRepositories();
    const otherServer = await startServer(createAppForTests({ repositories }));

    const response = await fetch(`${otherServer.baseUrl}/api/health`);
    await otherServer.close();

    expect(response.status).toBe(503);
  });

  it('US-01: speichert neue Benutzer in der übergebenen Datenablage', async () => {
    const repositories = new InMemoryRepositories();
    const otherServer = await startServer(createAppForTests({ repositories }));

    const response = await fetch(`${otherServer.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'anna.muster', password: 'kaffeetasseblau' }),
    });
    await otherServer.close();

    expect(response.status).toBe(201);
    const saved = await repositories.users.findByUsername(new Username('anna.muster'));
    expect(saved.id).toBe((await response.json()).id);
  });

  it('antwortet auf ungültiges JSON mit HTTP 400 und einer deutschen Meldung', async () => {
    const response = await fetch(`${server.baseUrl}/api/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{ "name": ',
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: { message: 'Der Inhalt der Anfrage ist kein gültiges JSON.' },
    });
  });

  it('antwortet auf einen zu grossen Inhalt mit HTTP 400 und einer deutschen Meldung', async () => {
    const tooLargeBody = JSON.stringify({ text: 'x'.repeat(200_000) });

    const response = await fetch(`${server.baseUrl}/api/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: tooLargeBody,
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: { message: 'Der Inhalt der Anfrage ist zu gross.' },
    });
  });

  it('antwortet auf einen unlesbaren Inhalt mit HTTP 400 und einer allgemeinen Meldung', async () => {
    const response = await fetch(`${server.baseUrl}/api/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=latin9' },
      body: '{}',
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: { message: 'Der Inhalt der Anfrage kann nicht gelesen werden.' },
    });
  });

  it('antwortet auf eine unbekannte Adresse mit HTTP 404 und nennt sie ohne Query', async () => {
    const response = await fetch(`${server.baseUrl}/api/unbekannt?token=geheim`);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: { message: 'Die Adresse GET /api/unbekannt gibt es nicht.' },
    });
  });

  it('US-03: registrieren, angemeldet sein, abmelden', async () => {
    // Eigener Name, weil sich alle Tests dieser Datei einen Server teilen.
    const registered = await post('/register', { username: 'max.muster', password: 'kaffeetasseblau' });
    expect(registered.status).toBe(201);
    const cookie = sessionCookieFrom(registered);

    const meBefore = await fetch(`${server.baseUrl}/api/auth/me`, { headers: { Cookie: cookie } });
    expect(meBefore.status).toBe(200);

    const loggedOut = await post('/logout', undefined, cookie);
    expect(loggedOut.status).toBe(204);

    const meAfter = await fetch(`${server.baseUrl}/api/auth/me`);
    expect(meAfter.status).toBe(401);
  });
});
