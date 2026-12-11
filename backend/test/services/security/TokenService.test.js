import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock } from '../../support/FixedClock.js';
import { TokenService } from '../../../src/services/security/TokenService.js';

// Nur für Tests. Das echte Geheimnis kommt aus der .env.
const SECRET = 'test-geheimnis-mit-mindestens-32-zeichen';
const OTHER_SECRET = 'anderes-geheimnis-mit-mindestens-32-zeichen';

describe('TokenService', () => {
  let clock;
  let service;

  beforeEach(() => {
    clock = new FixedClock('2026-12-01T08:00:00Z');
    service = new TokenService({ secret: SECRET, clock });
  });

  it('US-02: liest die Benutzer-ID aus einem ausgestellten Token', () => {
    const token =  service.issue(1);

    expect(service.verify(token)).toBe(1);
  });

  it('NFR-05: Token ist kurz vor Ablauf noch gültig', () => {
    const token =  service.issue(1);
    clock.setTo('2026-12-01T15:59:59Z');

    expect(service.verify(token)).toBe(1);
  });

  it('NFR-05: Token läuft nach 8 Stunden ab', () => {
    const token =  service.issue(1);
    clock.setTo('2026-12-01T16:00:00Z');

    expect(service.verify(token)).toBeNull();
  });

  it('NFR-05: Sitzung dauert 8 Stunden', () => {
    expect(service.lifetimeMs).toBe(8 * 60 * 60 * 1000);
  });

  it('lehnt ein Token mit fremdem Geheimnis ab',  () => {
    const otherService = new TokenService({ secret: OTHER_SECRET, clock });
    const token =  otherService.issue(1);

    expect(service.verify(token)).toBeNull();
  });

  it('lehnt ein verändertes Token ab', () => {
    const token =  service.issue(1);

    expect(service.verify(token + 'x')).toBeNull();
  });

  it('lehnt ein fehlendes Token ab', () => {
    expect(service.verify(undefined)).toBeNull();
  });

  it('lehnt ein zu kurzes Geheimnis ab',() => {
    expect(() => new TokenService({ secret: 'kurz', clock })).toThrow(RangeError);
  });
});