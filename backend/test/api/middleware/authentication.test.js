import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FixedClock } from '../../support/FixedClock.js';
import { createAuthenticationMiddleware } from '../../../src/api/middleware/authentication.js';
import { SESSION_COOKIE_NAME } from '../../../src/api/sessionCookie.js';
import { TokenService } from '../../../src/services/security/TokenService.js';
import { AuthenticationError } from '../../../src/domain/errors/AuthenticationError.js';

// Nur für Tests. Das echte Geheimnis kommt aus der .env.
const SECRET = 'test-geheimnis-mit-mindestens-32-zeichen';

describe('Authentifizierungs-Middleware', () => {
  let clock;
  let tokenService;
  let middleware;
  let next;

  beforeEach(() => {
    clock = new FixedClock('2026-12-01T08:00:00Z');
    tokenService = new TokenService({ secret: SECRET, clock });
    middleware = createAuthenticationMiddleware({ tokenService });
    next = vi.fn();
  });

  function requestWithToken(token) {
    return { cookies: { [SESSION_COOKIE_NAME]: token } };
  }

  /** Prüft, dass die Anfrage mit einem AuthenticationError abgelehnt wurde. */
  function expectRejected(request) {
    expect(next).toHaveBeenCalledOnce();
    const passedError = next.mock.calls[0][0];
    expect(passedError).toBeInstanceOf(AuthenticationError);
    expect(request.userId).toBeUndefined();
  }

  it('US-04: setzt die Benutzer-ID aus einem gültigen Token', () => {
    const request = requestWithToken( tokenService.issue(7));

    middleware(request, {}, next);

    expect(request.userId).toBe(7);
    expect(next).toHaveBeenCalledWith();
  });

  it('AK-04.3: lehnt eine Anfrage ohne Cookie ab', () => {
    const request = { cookies: {} };

    middleware(request, {}, next);

    expectRejected(request);
  });

  it('AK-04.3: lehnt eine Anfrage ohne Cookie-Daten ab', () => {
    // Fall: cookie-parser fehlt oder läuft erst nach dieser Middleware.
    const request = {};

    middleware(request, {}, next);

    expectRejected(request);
  });

  it('AK-04.3: lehnt ein ungültiges Token ab', () => {
    const request = requestWithToken('kein-token');

    middleware(request, {}, next);

    expectRejected(request);
  });

  it('NFR-05: lehnt ein abgelaufenes Token ab', () => {
    const request = requestWithToken( tokenService.issue(7));
    clock.setTo('2026-12-01T16:00:00Z');

    middleware(request, {}, next);

    expectRejected(request);
  });
});