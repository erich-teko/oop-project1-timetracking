import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';
import { CalendarDay } from '../../../src/domain/timeEntries/CalendarDay.js';
import { ReportPeriod } from '../../../src/domain/timeEntries/ReportPeriod.js';
import { captureError } from '../../support/captureError.js';

const MS_PER_HOUR = 60 * 60 * 1000;

const hoursOf = (period) => (period.endsAt() - period.startsAt()) / MS_PER_HOUR;

describe('ReportPeriod (#77)', () => {
  it('AK-25.1 / FR-26: dauert vom Von-Datum 00:00 bis zum Bis-Datum 24:00 Ortszeit', () => {
    const period = ReportPeriod.fromIsoDates('2026-11-01', '2026-11-30');

    expect(period.firstDay.isoDate).toBe('2026-11-01');
    expect(period.lastDay.isoDate).toBe('2026-11-30');
    expect(period.startsAt()).toEqual(new Date('2026-11-01T00:00+01:00'));
    expect(period.endsAt()).toEqual(new Date('2026-12-01T00:00+01:00'));
  });

  it('A-25: Gegeben Von- und Bis-Datum sind gleich, dann umfasst der Zeitraum genau diesen Tag', () => {
    const period = ReportPeriod.fromIsoDates('2026-11-23', '2026-11-23');

    expect(period.startsAt()).toEqual(new Date('2026-11-23T00:00+01:00'));
    expect(period.endsAt()).toEqual(new Date('2026-11-24T00:00+01:00'));
  });

  it.each([
    ['2026-11-23', '2026-11-22'],
    ['2026-12-01', '2026-11-30'],
    ['2027-01-01', '2026-12-31'],
  ])('AK-25.3: Gegeben Von %s und Bis %s, dann meldet er das Feld "to"', (from, to) => {
    const error = captureError(() => ReportPeriod.fromIsoDates(from, to));

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.message).toBe('Bis-Datum muss nach dem Von-Datum liegen');
    expect(error.field).toBe('to');
  });

  it.each([
    ['Sommerzeit', '2026-03-29', 23],
    ['Winterzeit', '2026-10-25', 25],
  ])('FR-26: berücksichtigt die Umstellung auf %s', (_name, isoDate, hours) => {
    expect(hoursOf(ReportPeriod.fromIsoDates(isoDate, isoDate))).toBe(hours);
  });

  it('NFR-02: nimmt den 31.12.9999 als letzten möglichen Tag an', () => {
    const period = ReportPeriod.fromIsoDates('2026-11-01', '9999-12-31');

    expect(period.endsAt()).toEqual(new Date(Date.UTC(9999, 11, 31, 23)));
  });

  it('FR-26: geht über den Jahreswechsel', () => {
    const period = ReportPeriod.fromIsoDates('2026-12-31', '2027-01-01');

    expect(hoursOf(period)).toBe(48);
  });

  it.each([undefined, null, '', '23.11.2026', '2026-02-30'])(
    'NFR-02 / NFR-03: lehnt das Datum %s ab und nennt das Feld',
    (invalidDate) => {
      const fromError = captureError(() => ReportPeriod.fromIsoDates(invalidDate, '2026-11-30'));
      const toError = captureError(() => ReportPeriod.fromIsoDates('2026-11-01', invalidDate));

      expect(fromError).toBeInstanceOf(ValidationError);
      expect(fromError.message).toBe('Bitte ein gültiges Datum angeben.');
      expect(fromError.field).toBe('from');
      expect(toError).toBeInstanceOf(ValidationError);
      expect(toError.message).toBe('Bitte ein gültiges Datum angeben.');
      expect(toError.field).toBe('to');
    },
  );

  it('AK-25.1: enthält seinen Beginn, aber nicht mehr sein Ende', () => {
    const period = ReportPeriod.fromIsoDates('2026-11-01', '2026-11-30');

    expect(period.contains(new Date('2026-10-31T23:59+01:00'))).toBe(false);
    expect(period.contains(new Date('2026-11-01T00:00+01:00'))).toBe(true);
    expect(period.contains(new Date('2026-11-30T23:59+01:00'))).toBe(true);
    expect(period.contains(new Date('2026-12-01T00:00+01:00'))).toBe(false);
  });

  it('ist unveränderlich', () => {
    const period = ReportPeriod.fromIsoDates('2026-11-01', '2026-11-30');
    period.startsAt().setFullYear(2000);

    expect(Object.isFrozen(period)).toBe(true);
    expect(period.startsAt()).toEqual(new Date('2026-11-01T00:00+01:00'));
  });

  it('Gegeben kein CalendarDay, dann meldet er einen Programmierfehler', () => {
    const day = new CalendarDay('2026-11-23');

    expect(() => new ReportPeriod({ firstDay: '2026-11-23', lastDay: day })).toThrow(TypeError);
    expect(() => new ReportPeriod({ firstDay: day, lastDay: '2026-11-23' })).toThrow(TypeError);
  });
});
