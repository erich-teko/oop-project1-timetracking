import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock } from '../../support/FixedClock.js';
import { LoginThrottle } from '../../../src/domain/user/LoginThrottle.js';

describe('LoginThrottle', () => {
  let clock;
  let throttle;

  beforeEach(() => {
    clock = new FixedClock('2026-12-01T10:00:00Z');
    throttle = new LoginThrottle({ clock });
  });

  /** Beginnt zu jeder Zeit einen Versuch, ohne ihn als erfolgreich zu melden. */
  function attemptAt(username, times) {
    for (const time of times) {
      clock.setTo(`2026-12-01T${time}:00Z`);
      throttle.tryAttempt(username);
    }
  }

  it('AK-02.4: sperrt nach 5 Fehlversuchen', () => {
    attemptAt('anna.muster', ['10:00', '10:01', '10:02', '10:03', '10:04']);
    clock.setTo('2026-12-01T10:05:00Z');

    expect(throttle.isLocked('anna.muster')).toBe(true);
  });

  it('AK-02.4: lehnt den sechsten Versuch ab', () => {
    attemptAt('anna.muster', ['10:00', '10:01', '10:02', '10:03', '10:04']);
    clock.setTo('2026-12-01T10:05:00Z');

    expect(throttle.tryAttempt('anna.muster')).toBe(false);
  });

  it('FR-06: erlaubt den fünften Versuch noch', () => {
    attemptAt('anna.muster', ['10:00', '10:01', '10:02', '10:03']);
    clock.setTo('2026-12-01T10:04:00Z');

    expect(throttle.tryAttempt('anna.muster')).toBe(true);
  });

  it('FR-06: zählt einen Versuch schon beim Beginn', () => {
    // Fünf Versuche gleichzeitig, keiner ist abgeschlossen. Der sechste muss trotzdem gesperrt sein.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      throttle.tryAttempt('anna.muster');
    }

    expect(throttle.tryAttempt('anna.muster')).toBe(false);
  });

  it('AK-02.5: hebt die Sperre nach 15 Minuten auf', () => {
    attemptAt('anna.muster', ['10:00', '10:01', '10:02', '10:03', '10:04']);
    clock.setTo('2026-12-01T10:19:00Z');

    expect(throttle.isLocked('anna.muster')).toBe(false);
  });

  it('FR-06: sperrt bis kurz vor Ablauf der 15 Minuten', () => {
    attemptAt('anna.muster', ['10:00', '10:01', '10:02', '10:03', '10:04']);
    clock.setTo('2026-12-01T10:18:59Z');

    expect(throttle.isLocked('anna.muster')).toBe(true);
  });

  it('FR-06: sperrt nach 4 Fehlversuchen noch nicht', () => {
    attemptAt('anna.muster', ['10:00', '10:01', '10:02', '10:03']);
    clock.setTo('2026-12-01T10:04:00Z');

    expect(throttle.isLocked('anna.muster')).toBe(false);
  });

  it('AK-02.6: setzt den Zähler nach einer erfolgreichen Anmeldung zurück', () => {
    attemptAt('anna.muster', ['10:00', '10:01', '10:02', '10:03', '10:04']);
    throttle.recordSuccess('anna.muster');
    attemptAt('anna.muster', ['10:05']);

    expect(throttle.isLocked('anna.muster')).toBe(false);
  });

  it('FR-06: zählt nur Fehlversuche der letzten 15 Minuten', () => {
    // Um 10:16 liegt der Versuch von 10:00 genau 16 Minuten zurück und zählt nicht mehr. Es bleiben 4.
    attemptAt('anna.muster', ['10:00', '10:10', '10:11', '10:12', '10:16']);

    expect(throttle.isLocked('anna.muster')).toBe(false);
  });

  it('FR-06: sperrt nur den betroffenen Benutzernamen', () => {
    attemptAt('anna.muster', ['10:00', '10:01', '10:02', '10:03', '10:04']);

    expect(throttle.isLocked('anna.muster')).toBe(true);
    expect(throttle.isLocked('max.muster')).toBe(false);
  });
});