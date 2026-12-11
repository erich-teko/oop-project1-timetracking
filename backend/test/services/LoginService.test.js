import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock } from '../support/FixedClock.js';
import { FakePasswordHasher } from '../support/FakePasswordHasher.js';
import { LoginService } from '../../src/services/LoginService.js';
import { InMemoryUserRepository } from '../../src/repositories/InMemoryUserRepository.js';
import { LoginThrottle } from '../../src/domain/user/LoginThrottle.js';
import { User } from '../../src/domain/user/User.js';
import { Username } from '../../src/domain/user/Username.js';
import { AuthenticationError } from '../../src/domain/errors/AuthenticationError.js';
import { ValidationError } from '../../src/domain/errors/ValidationError.js';

const WRONG_CREDENTIALS = 'Benutzername oder Passwort falsch';
const LOCKED = 'Zu viele Fehlversuche. Bitte später erneut versuchen.';
const PARALLEL_REQUESTS = 10;

describe('LoginService', () => {
  let clock;
  let repository;
  let service;

  beforeEach(async () => {
    clock = new FixedClock('2026-12-01T10:00:00Z');
    repository = new InMemoryUserRepository();
    service = new LoginService({
      userRepository: repository,
      passwordHasher: new FakePasswordHasher(),
      loginThrottle: new LoginThrottle({ clock }),
    });
    await repository.create(
      new User({
        username: new Username('anna.muster'),
        passwordHash: 'hashed:kaffeetasseblau',
      }),
    );
  });

  async function failAt(username, times) {
    for (const time of times) {
      clock.setTo(`2026-12-01T${time}:00Z`);
      await service.login({ username, password: 'falschespasswort' }).catch(() => {});
    }
  }

  function loginError(credentials) {
    return service.login(credentials).catch((caught) => caught);
  }

  /** Startet alle Anmeldungen, bevor die erste abgeschlossen ist. */
  function loginInParallel(credentials) {
    const requests = [];
    for (let request = 0; request < PARALLEL_REQUESTS; request += 1) {
      requests.push(loginError(credentials));
    }
    return Promise.all(requests);
  }

  function countMessages(errors, message) {
    return errors.filter((error) => error.message === message).length;
  }

  it('AK-02.1: meldet mit korrekten Daten an', async () => {
    const user = await service.login({ username: 'anna.muster', password: 'kaffeetasseblau' });

    expect(user.id).toBe(1);
  });

  it('FR-02: meldet auch mit "Anna.Muster" an', async () => {
    const user = await service.login({ username: 'Anna.Muster', password: 'kaffeetasseblau' });

    expect(user.id).toBe(1);
  });

  it('AK-02.2: lehnt ein falsches Passwort ab', async () => {
    const error = await loginError({ username: 'anna.muster', password: 'falschespasswort' });

    expect(error).toBeInstanceOf(AuthenticationError);
    expect(error.message).toBe(WRONG_CREDENTIALS);
  });

  it('AK-02.3: meldet bei unbekanntem Namen dasselbe', async () => {
    const error = await loginError({ username: 'max.unbekannt', password: 'kaffeetasseblau' });

    expect(error).toBeInstanceOf(AuthenticationError);
    expect(error.message).toBe(WRONG_CREDENTIALS);
  });

  it('AK-02.3: meldet bei ungültigem Namen dasselbe', async () => {
    const error = await loginError({ username: 'ab', password: 'kaffeetasseblau' });

    expect(error).not.toBeInstanceOf(ValidationError);
    expect(error).toBeInstanceOf(AuthenticationError);
    expect(error.message).toBe(WRONG_CREDENTIALS);
  });

  it('AK-02.4: sperrt nach 5 Fehlversuchen trotz korrektem Passwort', async () => {
    await failAt('anna.muster', ['10:00', '10:01', '10:02', '10:03', '10:04']);
    clock.setTo('2026-12-01T10:05:00Z');

    const error = await loginError({ username: 'anna.muster', password: 'kaffeetasseblau' });

    expect(error).toBeInstanceOf(AuthenticationError);
    expect(error.message).toBe(LOCKED);
  });

  it('FR-06: zählt Fehlversuche unabhängig von Gross- und Kleinschreibung', async () => {
    // Abwechselnde Schreibweise darf die Sperre nicht umgehen.
    const attempts = [
      ['anna.muster', '10:00'],
      ['Anna.Muster', '10:01'],
      ['anna.muster', '10:02'],
      ['Anna.Muster', '10:03'],
      ['anna.muster', '10:04'],
    ];
    for (const [username, time] of attempts) {
      await failAt(username, [time]);
    }
    clock.setTo('2026-12-01T10:05:00Z');

    const error = await loginError({ username: 'anna.muster', password: 'kaffeetasseblau' });

    expect(error).toBeInstanceOf(AuthenticationError);
    expect(error.message).toBe(LOCKED);
  });

  it('AK-02.5: meldet nach Ablauf der Sperre wieder an', async () => {
    await failAt('anna.muster', ['10:00', '10:01', '10:02', '10:03', '10:04']);
    clock.setTo('2026-12-01T10:19:00Z');

    const user = await service.login({ username: 'anna.muster', password: 'kaffeetasseblau' });

    expect(user.id).toBe(1);
  });

  it('AK-02.6: setzt den Zähler nach erfolgreicher Anmeldung zurück', async () => {
    await failAt('anna.muster', ['10:00', '10:01', '10:02', '10:03']);
    clock.setTo('2026-12-01T10:04:00Z');
    await service.login({ username: 'anna.muster', password: 'kaffeetasseblau' });
    await failAt('anna.muster', ['10:05']);
    clock.setTo('2026-12-01T10:06:00Z');

    const user = await service.login({ username: 'anna.muster', password: 'kaffeetasseblau' });

    expect(user.id).toBe(1);
  });

  it('AK-02.7: sperrt auch einen unbekannten Namen nach 5 Versuchen', async () => {
    await failAt('max.unbekannt', ['10:00', '10:01', '10:02', '10:03', '10:04']);
    clock.setTo('2026-12-01T10:05:00Z');

    const error = await loginError({ username: 'max.unbekannt', password: 'falschespasswort' });

    expect(error).toBeInstanceOf(AuthenticationError);
    expect(error.message).toBe(LOCKED);
  });

  it('FR-06: prüft bei gleichzeitigen Anfragen höchstens 5 Passwörter', async () => {
    const errors = await loginInParallel({ username: 'anna.muster', password: 'falschespasswort' });

    expect(countMessages(errors, WRONG_CREDENTIALS)).toBe(5);
    expect(countMessages(errors, LOCKED)).toBe(PARALLEL_REQUESTS - 5);
  });

    it('FR-06: sperrt das korrekte Passwort, solange 5 Fehlversuche laufen', async () => {
    const attacks = [];
    for (let attack = 0; attack < 5; attack += 1) {
      attacks.push(loginError({ username: 'anna.muster', password: 'falschespasswort' }));
    }

    const error = await loginError({ username: 'anna.muster', password: 'kaffeetasseblau' });
    await Promise.all(attacks);

    expect(error).toBeInstanceOf(AuthenticationError);
    expect(error.message).toBe(LOCKED);
  });
});