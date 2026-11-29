import { FixedClock } from '../../support/FixedClock.js';
import { LoginThrottle } from '../../../src/domain/user/LoginThrottle.js';
import { describe, expect, it } from 'vitest';

function failAt(clock, throttle, username, times) {
  for (const time of times) {
    clock.setTo(`2026-12-01T${time}:00Z`);
    throttle.recordFailure(username);
  }
}

describe('LoginThrottle', () => {
  it('AK-02.4: sperrt nach 5 Fehlversuchen', () => {
    const clock = new FixedClock('2026-12-01T10:00:00Z');
    const throttle = new LoginThrottle({ clock });

    failAt(clock, throttle, 'anna.muster', ['10:00', '10:01', '10:02', '10:03', '10:04']);
    clock.setTo('2026-12-01T10:05:00Z');

    expect(throttle.isLocked('anna.muster')).toBe(true);
  });

  it('AK-02.5: hebt die Sperre nach 15 Minuten auf', () => {
    const clock = new FixedClock('2026-12-01T10:00:00Z');
    const throttle = new LoginThrottle({ clock });

    failAt(clock, throttle, 'anna.muster', ['10:00', '10:01', '10:02', '10:03', '10:04']);
    clock.setTo('2026-12-01T10:19:00Z');

    expect(throttle.isLocked('anna.muster')).toBe(false);
  });

  it('FR-06: sperrt bis kurz vor Ablauf der 15 Minuten', () => {
    const clock = new FixedClock('2026-12-01T10:00:00Z');
    const throttle = new LoginThrottle({ clock });

    failAt(clock, throttle, 'anna.muster', ['10:00', '10:01', '10:02', '10:03', '10:04']);
    clock.setTo('2026-12-01T10:18:59Z');

    expect(throttle.isLocked('anna.muster')).toBe(true);
  });

  it('FR-06: sperrt nach 4 Fehlversuchen noch nicht', () => {
    const clock = new FixedClock('2026-12-01T10:00:00Z');
    const throttle = new LoginThrottle({ clock });

    failAt(clock, throttle, 'anna.muster', ['10:00', '10:01', '10:02', '10:03']);
    clock.setTo('2026-12-01T10:04:00Z');

    expect(throttle.isLocked('anna.muster')).toBe(false);
  });

  it('AK-02.6: setzt den Zähler nach einer erfolgreichen Anmeldung zurück', () => {
    const clock = new FixedClock('2026-12-01T10:00:00Z');
    const throttle = new LoginThrottle({ clock });

    failAt(clock, throttle, 'anna.muster', ['10:00', '10:01', '10:02', '10:03']);
    clock.setTo('2026-12-01T10:04:00Z');
    throttle.recordSuccess('anna.muster');
    failAt(clock, throttle, 'anna.muster', ['10:05']);

    expect(throttle.isLocked('anna.muster')).toBe(false);
  });

  it('FR-06: zählt nur Fehlversuche der letzten 15 Minuten', () => {
    const clock = new FixedClock('2026-12-01T10:00:00Z');
    const throttle = new LoginThrottle({ clock });

    // Um 10:20 liegt der Fehlversuch von 10:00 genau 20 Minuten zurück
    // und zählt nicht mehr. Es bleiben 4.
    failAt(clock, throttle, 'anna.muster', ['10:00', '10:05', '10:10', '10:15', '10:20']);

    expect(throttle.isLocked('anna.muster')).toBe(false);
  });

  it('FR-06: sperrt nur den betroffenen Benutzernamen', () => {
    const clock = new FixedClock('2026-12-01T10:00:00Z');
    const throttle = new LoginThrottle({ clock });

    failAt(clock, throttle, 'anna.muster', ['10:00', '10:01', '10:02', '10:03', '10:04']);

    expect(throttle.isLocked('max.muster')).toBe(false);
    expect(throttle.isLocked('anna.muster')).toBe(true);
  });
});