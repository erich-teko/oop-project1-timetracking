import { describe, expect, it } from 'vitest';
import { Username } from '../../../src/domain/user/Username.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';

/**
 * Führt die Erzeugung aus und gibt den geworfenen Fehler zurück.
 * Schlägt fehl, wenn gar kein Fehler geworfen wird.
 */
function captureError(fn) {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('Es wurde ein Fehler erwartet, aber keiner geworfen.');
}

describe('Username', () => {
  it('AK-01.4: lehnt einen Benutzernamen mit 2 Zeichen ab', () => {
    const error = captureError(() => new Username('ab'));

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe('username');
  });

  it('FR-03: akzeptiert 3 Zeichen', () => {
    const username = new Username('abc');

    expect(username.value).toBe('abc');
  });

  it('FR-03: akzeptiert 30 Zeichen', () => {
    const input = 'a'.repeat(30);

    const username = new Username(input);

    expect(username.value).toBe(input);
  });

  it('FR-03: lehnt 31 Zeichen ab', () => {
    expect(() => new Username('a'.repeat(31))).toThrow(ValidationError);
  });

  it('FR-03: erlaubt Punkt, Bindestrich und Unterstrich', () => {
    const username = new Username('anna.muster_1-2');

    expect(username.value).toBe('anna.muster_1-2');
  });

  it('FR-03: lehnt Leerzeichen ab', () => {
    expect(() => new Username('anna muster')).toThrow(ValidationError);
  });

  it('FR-03: lehnt Umlaute ab', () => {
    expect(() => new Username('jörg')).toThrow(ValidationError);
  });

  it('FR-03: lehnt einen fehlenden Wert ab', () => {
    expect(() => new Username(undefined)).toThrow(ValidationError);
  });

  it('FR-02: speichert den Namen in Kleinbuchstaben', () => {
    const username = new Username('Anna.Muster');

    expect(username.value).toBe('anna.muster');
  });

  it('FR-02: "Anna.Muster" und "anna.muster" sind gleich', () => {
    const first = new Username('Anna.Muster');
    const second = new Username('anna.muster');

    expect(first.equals(second)).toBe(true);
  });

  it('FR-02: unterscheidet "anna.muster" und "max.muster"', () => {
    const first = new Username('anna.muster');
    const second = new Username('max.muster');

    expect(first.equals(second)).toBe(false);
  });
});