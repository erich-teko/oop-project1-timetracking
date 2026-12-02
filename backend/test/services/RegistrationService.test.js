import { beforeEach, describe, expect, it } from 'vitest';
import { FakePasswordHasher } from '../support/FakePasswordHasher.js';
import { RegistrationService } from '../../src/services/RegistrationService.js';
import { InMemoryUserRepository } from '../../src/repositories/InMemoryUserRepository.js';
import { PasswordPolicy } from '../../src/domain/user/PasswordPolicy.js';
import { Username } from '../../src/domain/user/Username.js';
import { UsernameAlreadyTakenError } from '../../src/domain/errors/UsernameAlreadyTakenError.js';
import { ValidationError } from '../../src/domain/errors/ValidationError.js';

describe('RegistrationService', () => {
  let repository;
  let service;

  beforeEach(() => {
    repository = new InMemoryUserRepository();
    service = new RegistrationService({
      userRepository: repository,
      passwordPolicy: new PasswordPolicy({ blocklist: ['passwort1234'] }),
      passwordHasher: new FakePasswordHasher(),
    });
  });

  function findAnna() {
    return repository.findByUsername(new Username('anna.muster'));
  }

  it('AK-01.1: legt ein Konto an', async () => {
    const user = await service.register({ username: 'anna.muster', password: 'kaffeetasseblau' });

    const found = await findAnna();

    expect(user.id).toBeDefined();
    expect(found).not.toBeNull();
    expect(found.id).toBe(user.id);
  });

  it('NFR-04: speichert nur den Hash des Passworts', async () => {
    await service.register({ username: 'anna.muster', password: 'kaffeetasseblau' });

    const found = await findAnna();

    expect(found.passwordHash).toBe('hashed:kaffeetasseblau');
    expect(found.passwordHash).not.toBe('kaffeetasseblau');
  });

  it('AK-01.2: lehnt "Anna.Muster" ab, wenn "anna.muster" existiert', async () => {
    await service.register({ username: 'anna.muster', password: 'kaffeetasseblau' });

    const error = await service
      .register({ username: 'Anna.Muster', password: 'teekannegruen' })
      .catch((caught) => caught);

    expect(error).toBeInstanceOf(UsernameAlreadyTakenError);
    expect(error.message).toBe('Benutzername bereits vergeben');
  });

  it('AK-01.2: legt bei vergebenem Namen kein zweites Konto an', async () => {
    await service.register({ username: 'anna.muster', password: 'kaffeetasseblau' });

    await expect(
      service.register({ username: 'Anna.Muster', password: 'teekannegruen' }),
    ).rejects.toThrow(UsernameAlreadyTakenError);

    const found = await findAnna();
    expect(found.id).toBe(1);
    expect(found.passwordHash).toBe('hashed:kaffeetasseblau');
  });

  it('AK-01.4: lehnt den Benutzernamen "ab" ab', async () => {
    const error = await service
      .register({ username: 'ab', password: 'kaffeetasseblau' })
      .catch((caught) => caught);

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe('username');
  });

  it('AK-01.5: legt bei einem gesperrten Passwort kein Konto an', async () => {
    await expect(
      service.register({ username: 'anna.muster', password: 'passwort1234' }),
    ).rejects.toThrow('Dieses Passwort ist zu häufig. Bitte ein anderes wählen.');

    expect(await findAnna()).toBeNull();
  });

  it('AK-01.6: legt bei einem Passwort mit Benutzernamen kein Konto an', async () => {
    await expect(
      service.register({ username: 'anna.muster', password: 'Anna.Muster-2026' }),
    ).rejects.toThrow('Das Passwort darf den Benutzernamen nicht enthalten.');

    expect(await findAnna()).toBeNull();
  });

  it('AK-01.7: legt bei einem wiederholten Zeichen kein Konto an', async () => {
    await expect(
      service.register({ username: 'anna.muster', password: 'aaaaaaaaaaaa' }),
    ).rejects.toThrow(ValidationError);

    expect(await findAnna()).toBeNull();
  });

  it('FR-02: legt bei gleichzeitiger Registrierung desselben Namens nur ein Konto an', async () => {
    // Beide Anfragen passieren die Vorprüfung, bevor eine von ihnen gespeichert hat.
    const results = await Promise.allSettled([
      service.register({ username: 'anna.muster', password: 'kaffeetasseblau' }),
      service.register({ username: 'Anna.Muster', password: 'teekannegruen' }),
    ]);

    const saved = results.filter((result) => result.status === 'fulfilled');
    const rejected = results.filter((result) => result.status === 'rejected');
    expect(saved).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toBeInstanceOf(UsernameAlreadyTakenError);

    const found = await findAnna();
    expect(found.id).toBe(saved[0].value.id);
  });
});