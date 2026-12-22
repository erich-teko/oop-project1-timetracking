import { describe, expect, it } from 'vitest';
import { DayList } from '../../../src/domain/timeEntries/DayList.js';
import { CalendarDay } from '../../../src/domain/timeEntries/CalendarDay.js';
import { TimeEntry } from '../../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../../src/domain/timeEntries/TimeRange.js';

const NOV_23 = new CalendarDay('2026-11-23');
const NOV_24 = new CalendarDay('2026-11-24');
const EVENING_OF_24_NOV = new Date('2026-11-24T20:00+01:00');

/** Zeiteintrag mit Beginn und Ende in Schweizer Winterzeit, ohne Ende ist er offen. */
function entry(id, start, end) {
  let range = new TimeRange(new Date(`${start}+01:00`));
  if (end !== undefined) {
    range = new TimeRange(new Date(`${start}+01:00`), new Date(`${end}+01:00`));
  }
  return new TimeEntry({ id, userId: 1, projectId: 1, description: 'Umsetzung', range });
}

function dayList(day, entries, now = EVENING_OF_24_NOV) {
  return new DayList({ day, entries, now });
}

describe('DayList (#75)', () => {
  it('AK-23.1: Gegeben Einträge in beliebiger Reihenfolge, dann sind sie nach Beginn sortiert', () => {
    const afternoon = entry(1, '2026-11-23T13:00', '2026-11-23T15:15');
    const morning = entry(2, '2026-11-23T08:00', '2026-11-23T09:30');

    const list = dayList(NOV_23, [afternoon, morning]);

    expect(list.entries().map((item) => item.id)).toEqual([2, 1]);
  });

  it('AK-23.1: Gegeben zwei Einträge mit gleichem Beginn, dann entscheidet die ID', () => {
    const second = entry(5, '2026-11-23T08:00', '2026-11-23T08:30');
    const first = entry(4, '2026-11-23T08:00', '2026-11-23T09:00');

    expect(dayList(NOV_23, [second, first]).entries().map((item) => item.id)).toEqual([4, 5]);
  });

  it('AK-23.2: Gegeben die Einträge 08:00–09:30 und 13:00–15:15, dann ist die Tagessumme 3:45', () => {
    const list = dayList(NOV_23, [
      entry(1, '2026-11-23T08:00', '2026-11-23T09:30'),
      entry(2, '2026-11-23T13:00', '2026-11-23T15:15'),
    ]);

    expect(list.totalMinutes()).toBe(225);
  });

  it('AK-23.3: Gegeben 23.11. 22:00 bis 24.11. 02:00, dann steht er in der Liste vom 23.11. mit 2:00 von 4:00', () => {
    const overnight = entry(1, '2026-11-23T22:00', '2026-11-24T02:00');

    const list = dayList(NOV_23, [overnight]);

    expect(list.entries()).toEqual([overnight]);
    expect(list.totalMinutes()).toBe(120);
    expect(list.minutesOf(overnight)).toBe(120);
    expect(list.durationOf(overnight)).toBe(240);
  });

  it('AK-23.3 / FR-24: Gegeben derselbe Eintrag, dann steht er auch in der Liste vom 24.11. mit 2:00, vor den Einträgen dieses Tages', () => {
    const overnight = entry(1, '2026-11-23T22:00', '2026-11-24T02:00');
    const morning = entry(2, '2026-11-24T08:00', '2026-11-24T09:00');

    const list = dayList(NOV_24, [morning, overnight]);

    expect(list.entries()).toEqual([overnight, morning]);
    expect(list.entries().map((item) => list.minutesOf(item))).toEqual([120, 60]);
    expect(list.totalMinutes()).toBe(180);
  });

  it('AK-23.3: Gegeben ein Eintrag endet genau um 00:00, dann steht er nur am Tag seines Beginns', () => {
    const untilMidnight = entry(1, '2026-11-23T22:00', '2026-11-24T00:00');

    expect(dayList(NOV_23, [untilMidnight]).entries()).toEqual([untilMidnight]);
    expect(dayList(NOV_24, [untilMidnight]).entries()).toEqual([]);
  });

  it('AK-23.4: Gegeben eine Zeit ist eben gestartet, dann steht sie mit 0 Minuten in der Liste', () => {
    const running = entry(1, '2026-11-23T08:00');
    const list = dayList(NOV_23, [running], new Date('2026-11-23T08:00:30+01:00'));

    expect(list.entries()).toEqual([running]);
    expect(list.totalMinutes()).toBe(0);
  });

  it('AK-23.4 / A-18: Gegeben eine Zeit läuft seit 08:00 und es ist 10:30, dann zählt sie in Dauer und Summe 2:30', () => {
    const running = entry(1, '2026-11-23T08:00');
    const now = new Date('2026-11-23T10:30:40+01:00');

    const list = dayList(NOV_23, [running], now);

    expect(list.entries()).toEqual([running]);
    expect(list.durationOf(running)).toBe(150);
    expect(list.totalMinutes()).toBe(150);
  });

  it('A-18 / FR-24: Gegeben eine Zeit läuft seit dem Vortag 17:00 und es ist 09:00, dann steht sie auch heute in der Liste mit 9:00', () => {
    const running = entry(1, '2026-11-22T17:00');
    const now = new Date('2026-11-23T09:00+01:00');

    const list = dayList(NOV_23, [running], now);

    expect(list.entries()).toEqual([running]);
    expect(list.totalMinutes()).toBe(540);
  });

  it('A-18: Gegeben ein späterer Tag, dann fehlt eine laufende Zeit dort und zählt nichts', () => {
    const running = entry(1, '2026-11-23T08:00');
    const now = new Date('2026-11-23T10:00+01:00');

    const list = dayList(NOV_24, [running], now);
    expect(list.entries()).toEqual([]);
    expect(list.totalMinutes()).toBe(0);
  });

  it('FR-24: Gegeben ein Eintrag, der am nächsten Tag beginnt, dann fehlt er und zählt nichts', () => {
    const list = dayList(NOV_23, [entry(1, '2026-11-24T00:00', '2026-11-24T01:00')]);

    expect(list.entries()).toEqual([]);
    expect(list.totalMinutes()).toBe(0);
  });

  it('US-23: Gegeben keine Einträge, dann ist die Liste leer und die Summe 0', () => {
    const list = dayList(NOV_23, []);

    expect(list.entries()).toEqual([]);
    expect(list.totalMinutes()).toBe(0);
    expect(list.day).toBe(NOV_23);
  });

  it('FR-23: Gegeben der 23.11., dann beginnt das Suchfenster 24 Stunden vor 00:00 und endet um 24:00', () => {
    const { from, to } = DayList.searchWindow(NOV_23);

    expect(from.toISOString()).toBe('2026-11-21T23:00:00.000Z');
    expect(to.toISOString()).toBe('2026-11-23T23:00:00.000Z');
  });

  it('FR-23: Gegeben ein Eintrag von 24 Stunden ab Beginn des Suchfensters, dann zählt er für den Tag nichts mehr', () => {
    const { from } = DayList.searchWindow(NOV_23);
    const longest = new TimeEntry({
      id: 1, userId: 1, projectId: 1, description: 'Umsetzung',
      range: new TimeRange(from, NOV_23.startsAt()),
    });

    expect(dayList(NOV_23, [longest]).totalMinutes()).toBe(0);
  });

  it('Gegeben eine spätere Änderung an der übergebenen Liste, dann bleibt die Tagesliste unverändert', () => {
    const entries = [entry(1, '2026-11-23T08:00', '2026-11-23T09:00')];
    const list = dayList(NOV_23, entries);

    entries.push(entry(2, '2026-11-23T10:00', '2026-11-23T11:00'));

    expect(list.entries()).toHaveLength(1);
  });

  it.each([
    ['kein CalendarDay', { day: '2026-11-23', entries: [], now: EVENING_OF_24_NOV }],
    ['keine Liste', { day: NOV_23, entries: null, now: EVENING_OF_24_NOV }],
    ['keine aktuelle Zeit', { day: NOV_23, entries: [], now: undefined }],
  ])('Gegeben %s, dann meldet er einen Programmierfehler', (_label, values) => {
    expect(() => new DayList(values)).toThrow(TypeError);
  });
});
