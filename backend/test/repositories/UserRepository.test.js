import { describe, expect, it } from 'vitest';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { User } from '../../src/domain/user/User.js';
import { Username } from '../../src/domain/user/Username.js';

// Platzhalter, kein echter bcrypt-Hash.
const PASSWORD_HASH = '$2b$10$abc';

// Unterklasse, die keine der abstrakten Methoden umsetzt.
class IncompleteUserRepository extends UserRepository {}

describe('UserRepository', () => {
  it('lässt sich nicht direkt erzeugen, weil es abstrakt ist', () => {
    expect(() => new UserRepository()).toThrow(TypeError);
  });

  it('verlangt, dass eine Unterklasse findByUsername() umsetzt', async () => {
    const repository = new IncompleteUserRepository();

    await expect(repository.findByUsername(new Username('anna.muster'))).rejects.toThrow();
  });

  it('verlangt, dass eine Unterklasse create() umsetzt', async () => {
    const repository = new IncompleteUserRepository();
    const user = new User({ username: new Username('anna.muster'), passwordHash: PASSWORD_HASH });

    await expect(repository.create(user)).rejects.toThrow();
  });
});