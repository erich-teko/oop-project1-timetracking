import { describe, expect, it } from 'vitest';
import { CalendarDay } from '../../../src/domain/timeEntries/CalendarDay.js';
import { CalendarWeek } from '../../../src/domain/timeEntries/CalendarWeek.js';
import { TimeEntry } from '../../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../../src/domain/timeEntries/TimeRange.js';
import { WeekReport } from '../../../src/domain/timeEntries/WeekReport.js';

const WEEK_OF_NOV_23 = new CalendarWeek(new CalendarDay('2026-11-23'));
const WEEK_OF_NOV_30 = new CalendarWeek(new CalendarDay('2026-11-30'));
const LATER = new Date('2026-12-07T12:00+01:00');
const WEBSITE = 1;
const HOSTING = 2;

/** Zeiteintrag mit Beginn und Ende als Zeitpunkt mit Versatz, ohne Ende ist er offen. */
function entry(projectId, start, end) {
  let range = new TimeRange(new Date(start));
  if (end !== undefined) {
    range = new TimeRange(new Date(start), new Date(end));
  }
  return new TimeEntry({ id: 1, userId: 1, projectId, description: 'Umsetzung', range });
}

function report(week, entries, now = LATER) {
  return new WeekReport({ week, entries, now });
}

const minutesPerDay = (weekReport) => weekReport.dayTotals().map(({ minutes }) => minutes);

describe('WeekReport (#76)', () => {
  it('AK-24.1: zeigt die Summe pro Wochentag von Montag bis Sonntag und die Wochensumme', () => {
    const weekReport = report(WEEK_OF_NOV_23, [
      entry(WEBSITE, '2026-11-23T08:00+01:00', '2026-11-23T09:30+01:00'),
      entry(HOSTING, '2026-11-23T13:00+01:00', '2026-11-23T15:15+01:00'),
      entry(WEBSITE, '2026-11-29T10:00+01:00', '2026-11-29T11:00+01:00'),
    ]);

    expect(weekReport.dayTotals().map(({ day }) => day.isoDate)).toEqual([
      '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29',
    ]);
    expect(minutesPerDay(weekReport)).toEqual([225, 0, 0, 0, 0, 0, 60]);
    expect(weekReport.totalMinutes()).toBe(285);
  });

  it('AK-24.2: zeigt die Summe pro Projekt', () => {
    const weekReport = report(WEEK_OF_NOV_23, [
      entry(WEBSITE, '2026-11-23T08:00+01:00', '2026-11-23T09:30+01:00'),
      entry(HOSTING, '2026-11-23T13:00+01:00', '2026-11-23T15:15+01:00'),
      entry(WEBSITE, '2026-11-24T10:00+01:00', '2026-11-24T11:00+01:00'),
    ]);

    expect(weekReport.projectTotals()).toEqual([
      { projectId: WEBSITE, minutes: 150 },
      { projectId: HOSTING, minutes: 135 },
    ]);
  });

  it('AK-24.2 / A-23: Gegeben ein Eintrag endet am Montag um 00:00, dann fehlt sein Projekt in dieser Woche', () => {
    const weekReport = report(WEEK_OF_NOV_23, [
      entry(HOSTING, '2026-11-22T22:00+01:00', '2026-11-23T00:00+01:00'),
    ]);

    expect(weekReport.projectTotals()).toEqual([]);
    expect(weekReport.totalMinutes()).toBe(0);
  });

  it('AK-24.3: Gegeben Sonntag 22:00 bis Montag 01:00, dann zählt 2:00 zur Woche vom 23.11. und 1:00 zur Woche vom 30.11.', () => {
    const overnight = entry(WEBSITE, '2026-11-29T22:00+01:00', '2026-11-30T01:00+01:00');

    const first = report(WEEK_OF_NOV_23, [overnight]);
    const second = report(WEEK_OF_NOV_30, [overnight]);

    expect(minutesPerDay(first)).toEqual([0, 0, 0, 0, 0, 0, 120]);
    expect(first.totalMinutes()).toBe(120);
    expect(first.projectTotals()).toEqual([{ projectId: WEBSITE, minutes: 120 }]);
    expect(minutesPerDay(second)).toEqual([60, 0, 0, 0, 0, 0, 0]);
    expect(second.totalMinutes()).toBe(60);
    expect(second.projectTotals()).toEqual([{ projectId: WEBSITE, minutes: 60 }]);
  });

  it('AK-24.4: Gegeben Sonntag 29.03.2026 01:00–04:00 mit der Umstellung auf Sommerzeit, dann zeigt sie 2:00', () => {
    const week = new CalendarWeek(new CalendarDay('2026-03-23'));

    const weekReport = report(week, [entry(WEBSITE, '2026-03-29T01:00+01:00', '2026-03-29T04:00+02:00')]);

    expect(minutesPerDay(weekReport)).toEqual([0, 0, 0, 0, 0, 0, 120]);
    expect(weekReport.totalMinutes()).toBe(120);
  });

  it('FR-26: Gegeben Sonntag 25.10.2026 01:00–04:00 mit der Umstellung auf Winterzeit, dann zeigt sie 4:00', () => {
    const week = new CalendarWeek(new CalendarDay('2026-10-25'));

    const weekReport = report(week, [entry(WEBSITE, '2026-10-25T01:00+02:00', '2026-10-25T04:00+01:00')]);

    expect(weekReport.totalMinutes()).toBe(240);
  });

  it('A-18: Gegeben eine Zeit läuft seit Dienstag 22:00 und es ist Mittwoch 01:30, dann zählt sie an beiden Tagen bis jetzt', () => {
    const running = entry(WEBSITE, '2026-11-24T22:00+01:00');

    const weekReport = report(WEEK_OF_NOV_23, [running], new Date('2026-11-25T01:30+01:00'));

    expect(minutesPerDay(weekReport)).toEqual([0, 120, 90, 0, 0, 0, 0]);
    expect(weekReport.totalMinutes()).toBe(210);
  });

  it('FR-23: Gegeben ein Eintrag von 24 Stunden ab Montag 00:00, dann zählt er nur am Montag', () => {
    const weekReport = report(WEEK_OF_NOV_23, [
      entry(WEBSITE, '2026-11-23T00:00+01:00', '2026-11-24T00:00+01:00'),
    ]);

    expect(minutesPerDay(weekReport)).toEqual([1440, 0, 0, 0, 0, 0, 0]);
  });

  it('US-24: Gegeben keine Einträge, dann sind alle Summen 0', () => {
    const weekReport = report(WEEK_OF_NOV_23, []);

    expect(minutesPerDay(weekReport)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(weekReport.projectTotals()).toEqual([]);
    expect(weekReport.totalMinutes()).toBe(0);
    expect(weekReport.week).toBe(WEEK_OF_NOV_23);
  });

  it('FR-23: das Suchfenster beginnt 24 Stunden vor Montag 00:00 und endet am Sonntag um 24:00', () => {
    expect(WeekReport.searchWindow(WEEK_OF_NOV_23)).toEqual({
      from: new Date('2026-11-22T00:00+01:00'),
      to: new Date('2026-11-30T00:00+01:00'),
    });
  });

  it.each([
    ['keine CalendarWeek', { week: '2026-11-23', entries: [], now: LATER }],
    ['keine Liste', { week: WEEK_OF_NOV_23, entries: null, now: LATER }],
    ['keine aktuelle Zeit', { week: WEEK_OF_NOV_23, entries: [], now: undefined }],
  ])('Gegeben %s, dann meldet er einen Programmierfehler', (_label, values) => {
    expect(() => new WeekReport(values)).toThrow(TypeError);
  });
});
