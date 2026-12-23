import { describe, expect, it } from 'vitest';
import { TimeRange } from '../../../src/domain/timeEntries/TimeRange.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';

const range = (start, end) => new TimeRange(new Date(start), end === undefined ? null : new Date(end));

describe('TimeRange (#78)', () => {
  it('#78 / FR-18: schneidet Sekunden ab und bleibt unveränderlich', () => {
    const start = new Date('2026-12-08T08:00:40Z');
    const end = new Date('2026-12-08T08:01:59Z');
    const period = new TimeRange(start, end);
    start.setUTCHours(9);
    end.setUTCHours(9);
    period.start.setUTCMinutes(50);
    period.end.setUTCMinutes(51);
    expect(period.start.toISOString()).toBe('2026-12-08T08:00:00.000Z');
    expect(period.end.toISOString()).toBe('2026-12-08T08:01:00.000Z');
    expect(Object.isFrozen(period)).toBe(true);
    expect(period.durationMinutes()).toBe(1);
  });

  it('AK-16.2: meldet ein Ende vor dem Beginn mit dem Wortlaut aus L2', () => {
    expect(() => range('2026-12-08T13:00Z', '2026-12-08T12:00Z'))
      .toThrow('Ende muss nach dem Beginn liegen');
  });

  it('AK-16.3: meldet mehr als 24 Stunden mit dem Wortlaut aus L2', () => {
    expect(() => range('2026-12-08T08:00Z', '2026-12-09T08:01Z'))
      .toThrow('Ein Eintrag darf höchstens 24 Stunden dauern');
  });

  it('FR-19 / AK-16.5: verwirft Start und Ende in derselben Minute', () => {
    expect(() => range('2026-12-08T08:00:40Z', '2026-12-08T08:00:59Z')).toThrow(ValidationError);
  });

  it('FR-23: erlaubt genau 24 Stunden, aber keine längere oder rückwärts laufende Zeitspanne', () => {
    expect(range('2026-12-08T08:00Z', '2026-12-09T08:00Z').durationMinutes()).toBe(1440);
    expect(() => range('2026-12-08T08:00Z', '2026-12-08T07:59Z')).toThrow(ValidationError);
  });

  it.each([
    ['FR-24: Mitternacht', '2026-12-08T23:50+01:00', '2026-12-09T00:10+01:00', 20],
    ['FR-26: Wechsel zur Sommerzeit', '2026-03-29T01:30+01:00', '2026-03-29T03:30+02:00', 60],
    ['FR-26: doppelte Stunde im Herbst', '2026-10-25T02:30+02:00', '2026-10-25T02:30+01:00', 60],
  ])('%s misst die abgelaufene Zeit', (_case, start, end, minutes) => {
    expect(range(start, end).durationMinutes()).toBe(minutes);
  });

  it('FR-27 / FR-28: erkennt echte Überschneidungen, nicht bloss berührende Grenzen', () => {
    const first = range('2026-12-08T09:00Z', '2026-12-08T10:00Z');
    expect(first.overlaps(range('2026-12-08T10:00Z', '2026-12-08T11:00Z'))).toBe(false);
    expect(first.overlaps(range('2026-12-08T09:59Z', '2026-12-08T11:00Z'))).toBe(true);
  });

  it('FR-29: behandelt einen offenen Eintrag nur bis zur vorgegebenen Zeit als laufend', () => {
    const open = range('2026-12-08T10:00Z');
    const now = new Date('2026-12-08T10:30Z');
    expect(open.durationMinutes(now)).toBe(30);
    expect(open.overlaps(range('2026-12-08T10:30Z', '2026-12-08T11:00Z'), now)).toBe(false);
    expect(open.overlaps(range('2026-12-08T10:29Z', '2026-12-08T11:00Z'), now)).toBe(true);
  });

  it('FR-29: verlangt bei einer offenen Zeitspanne explizit den aktuellen Zeitpunkt', () => {
    expect(() => range('2026-12-08T10:00Z').durationMinutes()).toThrow(TypeError);
  });

  it('FR-20 / FR-21: bestimmt den Kalendertag nach Europe/Zurich', () => {
    const evening = range('2026-12-07T21:15Z');
    const laterEvening = range('2026-12-07T22:30Z');
    const afterMidnight = range('2026-12-07T23:15Z');

    expect(evening.isOnSameCalendarDay(laterEvening)).toBe(true);
    expect(laterEvening.isOnSameCalendarDay(afterMidnight)).toBe(false);
  });
  it('FR-29: liefert das Ende, bei einer offenen Zeitspanne den aktuellen Zeitpunkt', () => {
    const now = new Date('2026-12-08T10:30:40Z');
    expect(range('2026-12-08T09:00Z', '2026-12-08T10:00Z').endAt(now).toISOString()).toBe('2026-12-08T10:00:00.000Z');
    expect(range('2026-12-08T10:00Z').endAt(now).toISOString()).toBe('2026-12-08T10:30:00.000Z');
    expect(() => range('2026-12-08T10:00Z').endAt()).toThrow(TypeError);
  });
});

describe('TimeRange.minutesWithin (#75)', () => {
  const dayOf23Nov = [new Date('2026-11-23T00:00+01:00'), new Date('2026-11-24T00:00+01:00')];
  const dayOf24Nov = [new Date('2026-11-24T00:00+01:00'), new Date('2026-11-25T00:00+01:00')];

  it('AK-23.2: Gegeben ein Eintrag ganz im Tag, dann zählt er ganz', () => {
    const morning = range('2026-11-23T08:00+01:00', '2026-11-23T09:30+01:00');

    expect(morning.minutesWithin(...dayOf23Nov)).toBe(90);
  });

  it('AK-23.3 / FR-24: Gegeben 23.11. 22:00 bis 24.11. 02:00, dann zählen je 2:00 zu beiden Tagen', () => {
    const overnight = range('2026-11-23T22:00+01:00', '2026-11-24T02:00+01:00');

    expect(overnight.minutesWithin(...dayOf23Nov)).toBe(120);
    expect(overnight.minutesWithin(...dayOf24Nov)).toBe(120);
  });

  it('FR-24: Gegeben ein Eintrag an einem anderen Tag, dann zählt er 0 Minuten', () => {
    const otherDay = range('2026-11-25T08:00+01:00', '2026-11-25T09:00+01:00');

    expect(otherDay.minutesWithin(...dayOf23Nov)).toBe(0);
  });

  it('FR-28: Gegeben ein Eintrag, der um 24:00 endet, dann zählt für den nächsten Tag nichts', () => {
    const untilMidnight = range('2026-11-23T23:00+01:00', '2026-11-24T00:00+01:00');

    expect(untilMidnight.minutesWithin(...dayOf23Nov)).toBe(60);
    expect(untilMidnight.minutesWithin(...dayOf24Nov)).toBe(0);
  });

  it('AK-24.4 / FR-26: Gegeben Sonntag 29.03.2026 01:00–04:00 mit Umstellung auf Sommerzeit, dann zählen 2:00', () => {
    const day = [new Date('2026-03-29T00:00+01:00'), new Date('2026-03-30T00:00+02:00')];
    const night = range('2026-03-29T01:00+01:00', '2026-03-29T04:00+02:00');

    expect(night.minutesWithin(...day)).toBe(120);
  });

  it('A-18 / AK-23.4: Gegeben eine laufende Zeit seit 08:00 und es ist 10:30, dann zählt sie 2:30', () => {
    const running = range('2026-11-23T08:00+01:00');

    expect(running.minutesWithin(...dayOf23Nov, new Date('2026-11-23T10:30:45+01:00'))).toBe(150);
  });

  it('A-18: Gegeben eine laufende Zeit seit dem Vortag, dann zählt heute nur der Teil ab 00:00 bis jetzt', () => {
    const running = range('2026-11-22T17:00+01:00');

    expect(running.minutesWithin(...dayOf23Nov, new Date('2026-11-23T09:00+01:00'))).toBe(540);
  });

  it('FR-29: Gegeben eine laufende Zeit ohne aktuelle Zeit, dann meldet er einen Programmierfehler', () => {
    expect(() => range('2026-11-23T08:00+01:00').minutesWithin(...dayOf23Nov)).toThrow(TypeError);
  });
});
