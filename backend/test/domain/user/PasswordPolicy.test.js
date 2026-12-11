import { describe, expect, it } from 'vitest';
import { PasswordPolicy } from '../../../src/domain/user/PasswordPolicy.js';
import { Username } from '../../../src/domain/user/Username.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';

// Vorerst kopiert aus Username.test.js.
// Sobald eine dritte Datei sie braucht: nach test/support/ verschieben.
function captureError(fn) {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('Es wurde ein Fehler erwartet, aber keiner geworfen.');
}

describe('PasswordPolicy', () => {
  const policy = new PasswordPolicy({ blocklist: ['passwort1234'] });
  const username = new Username('anna.muster');

  it('AK-01.3: lehnt ein Passwort mit 11 Zeichen ab', () => {
    const error = captureError(() => policy.validate('a1b2c3d4e5f', username));

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe('password');
  });

  it('FR-04: akzeptiert 12 Zeichen', () => {
    expect(() => policy.validate('kaffeetasseb', username)).not.toThrow();
  });

  it('FR-04: akzeptiert 64 Zeichen', () => {
    expect(() => policy.validate('ab'.repeat(32), username)).not.toThrow();
  });

  it('AK-01.8: lehnt ein Passwort mit 65 Zeichen ab', () => {
    expect(() => policy.validate('ab'.repeat(32) + 'c', username)).toThrow(ValidationError);
  });

  it('FR-04: verlangt keine Grossbuchstaben, Zahlen oder Sonderzeichen', () => {
    expect(() => policy.validate('kaffeetasseblau', username)).not.toThrow();
  });

  it('AK-01.5: lehnt ein Passwort von der Sperrliste ab', () => {
    expect(() => policy.validate('passwort1234', username)).toThrow(
      'Dieses Passwort ist zu häufig. Bitte ein anderes wählen.'
    );
  });

  it('FR-05: prüft die Sperrliste ohne Gross- und Kleinschreibung', () => {
    expect(() => policy.validate('Passwort1234', username)).toThrow(ValidationError);
  });

  it('AK-01.6: lehnt ein Passwort ab, das den Benutzernamen enthält', () => {
    expect(() => policy.validate('Anna.Muster-2026', username)).toThrow(
      'Das Passwort darf den Benutzernamen nicht enthalten.'
    );
  });

  it('AK-01.7: lehnt ein Passwort aus einem wiederholten Zeichen ab', () => {
    expect(() => policy.validate('aaaaaaaaaaaa', username)).toThrow(ValidationError);
  });

  it('FR-05: erkennt ein wiederholtes Zeichen ohne Gross- und Kleinschreibung', () => {
    expect(() => policy.validate('aAaAaAaAaAaA', username)).toThrow(ValidationError);
  });

  it('FR-04: lehnt ein fehlendes Passwort ab', () => {
    expect(() => policy.validate(undefined, username)).toThrow(ValidationError);
  });
});