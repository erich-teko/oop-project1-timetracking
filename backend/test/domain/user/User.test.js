import { describe, expect, it } from 'vitest';
import { User } from '../../../src/domain/user/User.js';
import { Username } from '../../../src/domain/user/Username.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';

// Platzhalter, kein echter bcrypt-Hash. Der User prüft nur, dass ein Hash vorhanden ist.
const PASSWORD_HASH = '$2b$10$abc';

describe('User', () => {
  it('US-01: erzeugt einen Benutzer mit Benutzername und Passwort-Hash', () => {
    const username = new Username('anna.muster');

    const user = new User({ id: 1, username, passwordHash: PASSWORD_HASH });

    expect(user.id).toBe(1);
    expect(user.username).toBe(username);
    expect(user.passwordHash).toBe(PASSWORD_HASH);
  });

  it('US-01: hat vor dem Speichern noch keine ID', () => {
    const user = new User({
      username: new Username('anna.muster'),
      passwordHash: PASSWORD_HASH,
    });

    expect(user.id).toBeUndefined();
  });

  it('US-01: verlangt ein Username-Objekt', () => {
    expect(
      () => new User({ username: 'anna.muster', passwordHash: PASSWORD_HASH })
    ).toThrow(ValidationError);
  });

  it('NFR-04: verlangt einen Passwort-Hash', () => {
    expect(
      () => new User({ username: new Username('anna.muster'), passwordHash: '' })
    ).toThrow(ValidationError);
  });
});