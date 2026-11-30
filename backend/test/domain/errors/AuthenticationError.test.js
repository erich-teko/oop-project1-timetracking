import { describe, expect, it } from 'vitest';
import { DomainError } from '../../../src/domain/errors/DomainError.js';
import { AuthenticationError } from '../../../src/domain/errors/AuthenticationError.js';

describe('AuthenticationError', () => {
  it('ist ein Domänenfehler mit eigenem Namen', () => {
    const error = new AuthenticationError('Benutzername oder Passwort falsch.');

    expect(error).toBeInstanceOf(DomainError);
    expect(error.name).toBe('AuthenticationError');
    expect(error.message).toBe('Benutzername oder Passwort falsch.');
  });
});