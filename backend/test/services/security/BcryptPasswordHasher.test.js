import bcrypt from 'bcryptjs';
import { describe, expect, it } from 'vitest';
import { BcryptPasswordHasher } from '../../../src/services/security/BcryptPasswordHasher.js';

describe('BcryptPasswordHasher', () => {
  // Kostenfaktor 10 hält die Tests schnell. Nur der Standardwert-Test erzeugt einen eigenen Hasher.
  const hasher = new BcryptPasswordHasher({ costFactor: 10 });

  it('NFR-04: speichert das Passwort nicht im Klartext', async () => {
    const hash = await hasher.hash('kaffeetasseblau');

    expect(hash).not.toContain('kaffeetasseblau');
  });

  it('NFR-04: verwendet standardmässig mindestens Kostenfaktor 10', async () => {
    const defaultHasher = new BcryptPasswordHasher();

    const hash = await defaultHasher.hash('kaffeetasseblau');

    expect(bcrypt.getRounds(hash)).toBeGreaterThanOrEqual(10);
  });

  it('NFR-04: lehnt einen Kostenfaktor unter 10 ab', () => {
    expect(() => new BcryptPasswordHasher({ costFactor: 9 })).toThrow(RangeError);
  });

  it('NFR-04: erzeugt für dasselbe Passwort verschiedene Hashes', async () => {
    // bcrypt verwendet jedes Mal ein zufälliges Salt.
    const first = await hasher.hash('kaffeetasseblau');
    const second = await hasher.hash('kaffeetasseblau');

    expect(first).not.toBe(second);
  });

  it('US-02: bestätigt das richtige Passwort', async () => {
    const hash = await hasher.hash('kaffeetasseblau');

    expect(await hasher.verify('kaffeetasseblau', hash)).toBe(true);
  });

  it('US-02: lehnt ein falsches Passwort ab', async () => {
    const hash = await hasher.hash('kaffeetasseblau');

    expect(await hasher.verify('teekannegruen', hash)).toBe(false);
  });
});