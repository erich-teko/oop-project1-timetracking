import { describe, expect, it } from 'vitest';
import { PasswordHasher } from '../../../src/services/security/PasswordHasher.js';

// Platzhalter, kein echter bcrypt-Hash.
const PASSWORD_HASH = '$2b$10$abc';

// Unterklasse, die keine der abstrakten Methoden umsetzt.
class IncompletePasswordHasher extends PasswordHasher {}

describe('PasswordHasher', () => {
  it('lässt sich nicht direkt erzeugen, weil er abstrakt ist', () => {
    expect(() => new PasswordHasher()).toThrow(TypeError);
  });

  it('verlangt, dass eine Unterklasse hash() umsetzt', async () => {
    const hasher = new IncompletePasswordHasher();

    await expect(hasher.hash('kaffeetasseblau'))
     .rejects.toThrow('IncompletePasswordHasher muss hash() umsetzen.');
  });

  it('verlangt, dass eine Unterklasse verify() umsetzt', async () => {
    const hasher = new IncompletePasswordHasher();

    await expect(hasher.verify('kaffeetasseblau', PASSWORD_HASH)).rejects.toThrow();
  });
});