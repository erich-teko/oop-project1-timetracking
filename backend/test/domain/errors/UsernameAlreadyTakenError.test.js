import { describe, expect, it } from 'vitest';
import { UsernameAlreadyTakenError } from '../../../src/domain/errors/UsernameAlreadyTakenError.js';
import { BusinessRuleError } from '../../../src/domain/errors/BusinessRuleError.js';

describe('UsernameAlreadyTakenError', () => {
  it('AK-01.2: meldet "Benutzername bereits vergeben"', () => {
    const error = new UsernameAlreadyTakenError();

    expect(error.message).toBe('Benutzername bereits vergeben');
  });

  it('NFR-03: nennt das Feld username, damit das Frontend die Meldung dort zeigt', () => {
    const error = new UsernameAlreadyTakenError();

    expect(error.field).toBe('username');
  });

  it('ist ein BusinessRuleError, damit die API mit HTTP 409 antwortet', () => {
    const error = new UsernameAlreadyTakenError();

    expect(error).toBeInstanceOf(BusinessRuleError);
    expect(error.name).toBe('UsernameAlreadyTakenError');
  });
});