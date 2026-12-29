import { describe, expect, it } from 'vitest';
import { ProjectReport } from '../../../src/domain/timeEntries/ProjectReport.js';
import { ReportPeriod } from '../../../src/domain/timeEntries/ReportPeriod.js';
import { TimeEntry } from '../../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../../src/domain/timeEntries/TimeRange.js';

const NOVEMBER = ReportPeriod.fromIsoDates('2026-11-01', '2026-11-30');
const LATER = new Date('2026-12-07T12:00+01:00');
const WEBSITE = 1;
const HOSTING = 2;

/** Zeiteintrag mit Beginn und Ende als Zeitpunkt mit Versatz, ohne Ende ist er offen. */
function entry(id, start, end, projectId = WEBSITE) {
  let range = new TimeRange(new Date(start));
  if (end !== undefined) {
    range = new TimeRange(new Date(start), new Date(end));
  }
  return new TimeEntry({ id, userId: 1, projectId, description: 'Umsetzung', range });
}

function report(entries, { period = NOVEMBER, now = LATER } = {}) {
  return new ProjectReport({ period, projectId: WEBSITE, entries, now });
}

const idsOf = (projectReport) => projectReport.entries().map(({ id }) => id);

describe('ProjectReport (#77)', () => {
  it('AK-25.1: zeigt alle Einträge im Zeitraum nach Beginn sortiert und deren Summe', () => {
    const projectReport = report([
      entry(1, '2026-11-23T13:00+01:00', '2026-11-23T15:15+01:00'),
      entry(2, '2026-11-23T08:00+01:00', '2026-11-23T09:30+01:00'),
      entry(3, '2026-10-30T08:00+01:00', '2026-10-30T09:00+01:00'),
      entry(4, '2026-12-01T08:00+01:00', '2026-12-01T09:00+01:00'),
    ]);

    expect(idsOf(projectReport)).toEqual([2, 1]);
    expect(projectReport.totalMinutes()).toBe(225);
    expect(projectReport.period).toBe(NOVEMBER);
  });

  it('AK-25.1: Gegeben zwei Einträge mit gleichem Beginn, dann entscheidet die ID', () => {
    const projectReport = report([
      entry(5, '2026-11-23T08:00+01:00', '2026-11-23T08:30+01:00'),
      entry(4, '2026-11-23T08:00+01:00', '2026-11-23T09:00+01:00'),
    ]);

    expect(idsOf(projectReport)).toEqual([4, 5]);
  });

  it('AK-25.1: lässt Einträge anderer Projekte weg', () => {
    const projectReport = report([
      entry(1, '2026-11-23T08:00+01:00', '2026-11-23T09:30+01:00'),
      entry(2, '2026-11-23T13:00+01:00', '2026-11-23T15:15+01:00', HOSTING),
    ]);

    expect(idsOf(projectReport)).toEqual([1]);
    expect(projectReport.totalMinutes()).toBe(90);
  });

  it('AK-25.1: Gegeben keine Einträge im Zeitraum, dann ist die Liste leer und die Summe 0', () => {
    const projectReport = report([]);

    expect(projectReport.entries()).toEqual([]);
    expect(projectReport.totalMinutes()).toBe(0);
  });

  it('AK-25.4: Gegeben 30.11. 22:00 bis 01.12. 02:00, dann zählen nur die 2:00 bis Ende des Bis-Datums', () => {
    const overnight = entry(1, '2026-11-30T22:00+01:00', '2026-12-01T02:00+01:00');
    const projectReport = report([overnight]);

    expect(projectReport.entries()).toEqual([overnight]);
    expect(projectReport.minutesOf(overnight)).toBe(120);
    expect(projectReport.durationOf(overnight)).toBe(240);
    expect(projectReport.totalMinutes()).toBe(120);
  });

  it('FR-24: Gegeben 31.10. 22:00 bis 01.11. 01:00, dann zählt nur die 1:00 ab Beginn des Von-Datums', () => {
    const overnight = entry(1, '2026-10-31T22:00+01:00', '2026-11-01T01:00+01:00');
    const projectReport = report([overnight]);

    expect(projectReport.entries()).toEqual([overnight]);
    expect(projectReport.minutesOf(overnight)).toBe(60);
    expect(projectReport.totalMinutes()).toBe(60);
  });

  it('FR-24: Gegeben ein Eintrag endet am Von-Datum um 00:00, dann fehlt er', () => {
    const projectReport = report([entry(1, '2026-10-31T22:00+01:00', '2026-11-01T00:00+01:00')]);

    expect(projectReport.entries()).toEqual([]);
    expect(projectReport.totalMinutes()).toBe(0);
  });

  it('AK-25.4: Gegeben ein Eintrag beginnt am Tag nach dem Bis-Datum um 00:00, dann fehlt er', () => {
    const projectReport = report([entry(1, '2026-12-01T00:00+01:00', '2026-12-01T01:00+01:00')]);

    expect(projectReport.entries()).toEqual([]);
    expect(projectReport.totalMinutes()).toBe(0);
  });

  it('A-25: Gegeben Von- und Bis-Datum sind gleich, dann zählt nur der Teil dieses Tages', () => {
    const period = ReportPeriod.fromIsoDates('2026-11-24', '2026-11-24');
    const projectReport = report([
      entry(1, '2026-11-23T22:00+01:00', '2026-11-24T02:00+01:00'),
      entry(2, '2026-11-24T23:00+01:00', '2026-11-25T01:00+01:00'),
    ], { period });

    expect(idsOf(projectReport)).toEqual([1, 2]);
    expect(projectReport.totalMinutes()).toBe(180);
  });

  it('A-18: Gegeben eine laufende Zeit, dann zählt sie bis jetzt', () => {
    const running = entry(1, '2026-11-23T08:00+01:00');
    const projectReport = report([running], { now: new Date('2026-11-23T09:15+01:00') });

    expect(projectReport.minutesOf(running)).toBe(75);
    expect(projectReport.totalMinutes()).toBe(75);
  });

  it('A-18: Gegeben eine eben gestartete Zeit, dann steht sie mit 0 Minuten in der Liste', () => {
    const start = '2026-11-23T08:00+01:00';
    const projectReport = report([entry(1, start)], { now: new Date(start) });

    expect(idsOf(projectReport)).toEqual([1]);
    expect(projectReport.totalMinutes()).toBe(0);
  });

  it('A-18 / AK-25.4: Gegeben eine laufende Zeit über das Bis-Datum hinaus, dann zählt sie bis Ende des Bis-Datums', () => {
    const running = entry(1, '2026-11-30T20:00+01:00');
    const projectReport = report([running], { now: new Date('2026-12-02T10:00+01:00') });

    expect(projectReport.minutesOf(running)).toBe(240);
    expect(projectReport.totalMinutes()).toBe(240);
  });

  it.each([
    ['Sommerzeit', '2026-03-29', '2026-03-29T01:00+01:00', '2026-03-29T04:00+02:00', 120],
    ['Winterzeit', '2026-10-25', '2026-10-25T01:00+02:00', '2026-10-25T04:00+01:00', 240],
  ])('FR-26: zählt 01:00–04:00 bei der Umstellung auf %s richtig', (_name, isoDate, start, end, minutes) => {
    const period = ReportPeriod.fromIsoDates(isoDate, isoDate);

    expect(report([entry(1, start, end)], { period }).totalMinutes()).toBe(minutes);
  });

  it('verändert die übergebene Liste nicht und ist unveränderlich', () => {
    const later = entry(1, '2026-11-23T13:00+01:00', '2026-11-23T15:15+01:00');
    const earlier = entry(2, '2026-11-23T08:00+01:00', '2026-11-23T09:30+01:00');
    const entries = [later, earlier];
    const projectReport = report(entries);
    projectReport.entries();
    entries.pop();

    expect(entries).toEqual([later]);
    expect(idsOf(projectReport)).toEqual([2, 1]);
    expect(Object.isFrozen(projectReport)).toBe(true);
  });

  it.each([
    ['period', '2026-11'],
    ['projectId', '1'],
    ['entries', null],
    ['now', '2026-12-07'],
  ])('Gegeben ein falscher Wert für %s, dann meldet er einen Programmierfehler', (name, value) => {
    const values = { period: NOVEMBER, projectId: WEBSITE, entries: [], now: LATER };

    expect(() => new ProjectReport({ ...values, [name]: value })).toThrow(TypeError);
  });
});
