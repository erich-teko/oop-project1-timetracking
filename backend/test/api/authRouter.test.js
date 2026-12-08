import express from 'express';
import cookieParser from 'cookie-parser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startServer } from '../support/startServer.js';
import { FixedClock } from '../support/FixedClock.js';
import { FakePasswordHasher } from '../support/FakePasswordHasher.js';
import { createAuthRouter } from '../../src/api/routes/authRouter.js';
import { createAuthenticationMiddleware } from '../../src/api/middleware/authentication.js';
import { createErrorHandler } from '../../src/api/middleware/errorHandler.js';
import { createJsonBodyParser } from '../../src/api/middleware/jsonBodyParser.js';
import { InMemoryUserRepository } from '../../src/repositories/InMemoryUserRepository.js';
import { TokenService } from '../../src/services/security/TokenService.js';
import { RegistrationService } from '../../src/services/RegistrationService.js';
import { LoginService } from '../../src/services/LoginService.js';
import { PasswordPolicy } from '../../src/domain/user/PasswordPolicy.js';
import { LoginThrottle } from '../../src/domain/user/LoginThrottle.js';

// Nur für Tests. Das echte Geheimnis kommt aus der .env.
const SECRET = 'test-geheimnis-mit-mindestens-32-zeichen';

/** Kleine App nur mit dem, was der Auth-Router braucht. */
function createTestApp() {
  const clock = new FixedClock('2026-12-01T08:00:00Z');
  const userRepository = new InMemoryUserRepository();
  const passwordHasher = new FakePasswordHasher();
  const tokenService = new TokenService({ secret: SECRET, clock });
  const registrationService = new RegistrationService({
    userRepository,
    passwordHasher,
    passwordPolicy: new PasswordPolicy({ blocklist: ['passwort1234'] }),
  });
  const loginService = new LoginService({
    userRepository,
    passwordHasher,
    loginThrottle: new LoginThrottle({ clock }),
  });

  const app = express();
  app.use(createJsonBodyParser());
  app.use(cookieParser());
  app.use(
    '/api/auth',
    createAuthRouter({
      registrationService,
      loginService,
      tokenService,
      authenticate: createAuthenticationMiddleware({ tokenService }),
    })
  );
  app.use(createErrorHandler({ logger: { error: vi.fn() } }));
  return app;
}

describe('Auth-Router', () => {
  let server;

  beforeEach(async () => {
    server = await startServer(createTestApp());
  });

  afterEach(() => server.close());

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

  function registerAnna() {
    return post('/register', { username: 'anna.muster', password: 'kaffeetasseblau' });
  }

  function getMe(cookie) {
    const headers = {};
    if (cookie) {
        headers.Cookie = cookie;
    }
    return fetch(`${server.baseUrl}/api/auth/me`, { headers });
  }

  it('AK-01.1: legt ein Konto an und meldet an', async () => {
    const response = await registerAnna();

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: 1, username: 'anna.muster' });
    expect(response.headers.get('set-cookie')).toMatch(/^session=/);
  });

  it('NFR-05: setzt das Cookie mit HttpOnly, SameSite=Strict und 8 Stunden', async () => {
    const response = await registerAnna();

    const setCookie = response.headers.get('set-cookie');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Strict');
    expect(setCookie).toContain('Max-Age=28800');
  });

  it('NFR-04: gibt keinen Passwort-Hash zurück', async () => {
    const response = await registerAnna();

    expect(await response.json()).not.toHaveProperty('passwordHash');
  });

  it('AK-01.2: meldet einen vergebenen Benutzernamen mit 409 beim Feld username', async () => {
    await registerAnna();

    const response = await post('/register', { username: 'Anna.Muster', password: 'teekannegruen' });

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: { message: 'Benutzername bereits vergeben', field: 'username' },
    });
  });

  it('AK-01.5: meldet ein gesperrtes Passwort mit 400 beim Feld password', async () => {
    const response = await post('/register', { username: 'anna.muster', password: 'passwort1234' });

    expect(response.status).toBe(400);
    expect((await response.json()).error.field).toBe('password');
  });

  it('AK-02.1: meldet mit korrekten Daten an', async () => {
    await registerAnna();

    const response = await post('/login', { username: 'anna.muster', password: 'kaffeetasseblau' });

    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toMatch(/^session=/);
  });

  it('AK-02.2: meldet ein falsches Passwort mit 401', async () => {
    await registerAnna();

    const response = await post('/login', { username: 'anna.muster', password: 'falschespasswort' });

    expect(response.status).toBe(401);
    expect((await response.json()).error.message).toBe('Benutzername oder Passwort falsch');
  });

  it('US-04: liefert die eigene ID mit gültigem Cookie', async () => {
    const cookie = sessionCookieFrom(await registerAnna());

    const response = await getMe(cookie);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: 1 });
  });

  it('AK-04.3: antwortet ohne Anmeldung mit 401', async () => {
    const response = await getMe();

    expect(response.status).toBe(401);
  });

  it('AK-03.1: löscht das Cookie beim Abmelden', async () => {
    const cookie = sessionCookieFrom(await registerAnna());

    const response = await post('/logout', undefined, cookie);

    expect(response.status).toBe(204);
    expect(response.headers.get('set-cookie')).toContain('session=;');
  });

  it('NFR-02: antwortet ohne Inhalt mit 400 statt 500', async () => {
    const response = await post('/register');

    expect(response.status).toBe(400);
  });
});