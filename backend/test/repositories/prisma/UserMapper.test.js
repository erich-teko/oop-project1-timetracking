import { describe, expect, it } from 'vitest';
import { UserMapper } from '../../../src/repositories/prisma/UserMapper.js';
import { User } from '../../../src/domain/user/User.js';
import { Username } from '../../../src/domain/user/Username.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';

// Platzhalter, kein echter bcrypt-Hash.
const PASSWORD_HASH = '$2b$10$abc';

describe('UserMapper', () => {
  const mapper = new UserMapper();

  it('erzeugt aus einer Zeile einen gültigen Benutzer', () => {
    const user = mapper.toDomain({ id: 7, username: 'anna.muster', passwordHash: PASSWORD_HASH });

    expect(user).toBeInstanceOf(User);
    expect(user.id).toBe(7);
    expect(user.username.value).toBe('anna.muster');
    expect(user.passwordHash).toBe(PASSWORD_HASH);
  });

  it('FR-02: speichert den Benutzernamen in Kleinbuchstaben und ohne ID', () => {
    const user = new User({ username: new Username('Anna.Muster'), passwordHash: PASSWORD_HASH });

    expect(mapper.toPersistence(user)).toEqual({ username: 'anna.muster', passwordHash: PASSWORD_HASH });
  });

  it('lehnt eine Zeile mit ungültigem Benutzernamen ab', () => {
    expect(() => mapper.toDomain({ id: 1, username: 'a', passwordHash: PASSWORD_HASH })).toThrow(ValidationError);
  });
});
