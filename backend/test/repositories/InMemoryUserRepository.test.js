import { beforeEach, describe, expect, it } from 'vitest';
import { InMemoryUserRepository } from '../../src/repositories/InMemoryUserRepository.js';
import { User } from '../../src/domain/user/User.js';
import { Username } from '../../src/domain/user/Username.js';

// Platzhalter, kein echter bcrypt-Hash.
const PASSWORD_HASH = '$2b$10$abc';

describe('InMemoryUserRepository', () => {
  let repository;
  let user;

  beforeEach(() => {
    repository = new InMemoryUserRepository();
    user = new User({ username: new Username('anna.muster'), passwordHash: PASSWORD_HASH });
  });

  it('US-01: vergibt beim Speichern eine ID', async () => {
    const saved = await repository.create(user);

    expect(saved.id).toBe(1);
  });

  it('US-01: vergibt fortlaufende IDs', async () => {
    const other = new User({ username: new Username('max.muster'), passwordHash: PASSWORD_HASH });

    const first = await repository.create(user);
    const second = await repository.create(other);

    expect(first.id).toBe(1);
    expect(second.id).toBe(2);
  });

  it('US-01: findet einen gespeicherten Benutzer über den Benutzernamen', async () => {
    const saved = await repository.create(user);

    const found = await repository.findByUsername(new Username('anna.muster'));

    expect(found.id).toBe(saved.id);
  });

  it('FR-02: findet "anna.muster" auch über "Anna.Muster"', async () => {
    const saved = await repository.create(user);

    const found = await repository.findByUsername(new Username('Anna.Muster'));

    expect(found).not.toBeNull();
    expect(found.id).toBe(saved.id);
  });

  it('US-01: liefert null für einen unbekannten Benutzernamen', async () => {
    const found = await repository.findByUsername(new Username('anna.muster'));

    expect(found).toBeNull();
  });
});