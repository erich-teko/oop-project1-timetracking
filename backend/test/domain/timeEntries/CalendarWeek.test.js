import { describe, expect, it } from 'vitest';
import { CalendarDay } from '../../../src/domain/timeEntries/CalendarDay.js';
import { CalendarWeek } from '../../../src/domain/timeEntries/CalendarWeek.js';

const MS_PER_HOUR = 60 * 60 * 1000;

const weekOf = (isoDate) => new CalendarWeek(new CalendarDay(isoDate));
const hoursOf = (week) => (week.endsAt() - week.startsAt()) / MS_PER_HOUR;

describe('CalendarWeek (#76)', () => {
  it.each(['2026-11-23', '2026-11-25', '2026-11-29'])(
    'AK-24.1 / FR-26: Gegeben der %s, dann dauert die Woche von Montag 23.11. bis Sonntag 29.11.',
    (isoDate) => {
      expect(weekOf(isoDate).days.map((day) => day.isoDate)).toEqual([
        '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29',
      ]);
    },
  );

  it('FR-26: beginnt am Montag 00:00 und endet am Sonntag 24:00 Ortszeit', () => {
    const week = weekOf('2026-11-25');

    expect(week.startsAt()).toEqual(new Date('2026-11-23T00:00+01:00'));
    expect(week.endsAt()).toEqual(new Date('2026-11-30T00:00+01:00'));
  });

  it('AK-24.4 / FR-26: dauert bei der Umstellung auf Sommerzeit eine Stunde weniger', () => {
    expect(hoursOf(weekOf('2026-03-29'))).toBe(167);
  });

  it('FR-26: dauert bei der Umstellung auf Winterzeit eine Stunde mehr', () => {
    expect(hoursOf(weekOf('2026-10-25'))).toBe(169);
  });

  it('A-23: nennt die Woche davor und danach', () => {
    const week = weekOf('2026-11-25');

    expect(week.previous().monday.isoDate).toBe('2026-11-16');
    expect(week.next().monday.isoDate).toBe('2026-11-30');
  });

  it('FR-26: geht über den Jahreswechsel', () => {
    const week = weekOf('2027-01-01');

    expect(week.monday.isoDate).toBe('2026-12-28');
    expect(week.sunday.isoDate).toBe('2027-01-03');
  });

  it('ist unveränderlich', () => {
    const week = weekOf('2026-11-25');

    expect(Object.isFrozen(week)).toBe(true);
    expect(() => week.days.push(new CalendarDay('2026-11-30'))).toThrow(TypeError);
  });

  it('Gegeben kein CalendarDay, dann meldet er einen Programmierfehler', () => {
    expect(() => new CalendarWeek('2026-11-23')).toThrow(TypeError);
  });
});
