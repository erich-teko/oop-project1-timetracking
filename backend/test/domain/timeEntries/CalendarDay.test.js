import { describe, expect, it } from 'vitest';
import { CalendarDay } from '../../../src/domain/timeEntries/CalendarDay.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';
import { captureError } from '../../support/captureError.js';

describe('CalendarDay (#75)', () => {
  it('FR-26: Gegeben ein Datum im Format JJJJ-MM-TT, dann ist der Tag gültig und unveränderlich', () => {
    const day = new CalendarDay('2026-11-23');

    expect(day.isoDate).toBe('2026-11-23');
    expect(String(day)).toBe('2026-11-23');
    expect(Object.isFrozen(day)).toBe(true);
  });

  it.each([
    ['ein Datum, das es nicht gibt', '2026-02-30'],
    ['einen Monat 13', '2026-13-01'],
    ['das Format TT.MM.JJJJ', '23.11.2026'],
    ['einen leeren Text', ''],
    ['keinen Text', undefined],
    ['eine Zahl', 20261123],
  ])('NFR-02 / NFR-03: Gegeben %s, dann meldet er das Feld date', (_label, value) => {
    const error = captureError(() => new CalendarDay(value));

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.message).toBe('Bitte ein gültiges Datum angeben.');
    expect(error.field).toBe('date');
  });

  it('FR-26: Gegeben der 29.02. eines Schaltjahrs, dann ist er gültig', () => {
    expect(new CalendarDay('2028-02-29').isoDate).toBe('2028-02-29');
  });

  it('FR-26: Gegeben ein Wintertag, dann beginnt er um 00:00 Ortszeit (UTC+1)', () => {
    const day = new CalendarDay('2026-11-23');

    expect(day.startsAt().toISOString()).toBe('2026-11-22T23:00:00.000Z');
    expect(day.endsAt().toISOString()).toBe('2026-11-23T23:00:00.000Z');
  });

  it('FR-26: Gegeben ein Sommertag, dann beginnt er um 00:00 Ortszeit (UTC+2)', () => {
    const day = new CalendarDay('2026-07-01');

    expect(day.startsAt().toISOString()).toBe('2026-06-30T22:00:00.000Z');
    expect(day.endsAt().toISOString()).toBe('2026-07-01T22:00:00.000Z');
  });

  it('FR-26: Gegeben die Umstellung auf Sommerzeit am 29.03.2026, dann dauert der Tag 23 Stunden', () => {
    const day = new CalendarDay('2026-03-29');

    expect(day.startsAt().toISOString()).toBe('2026-03-28T23:00:00.000Z');
    expect(day.endsAt().toISOString()).toBe('2026-03-29T22:00:00.000Z');
  });

  it('FR-26: Gegeben die Umstellung auf Winterzeit am 25.10.2026, dann dauert der Tag 25 Stunden', () => {
    const day = new CalendarDay('2026-10-25');

    expect(day.startsAt().toISOString()).toBe('2026-10-24T22:00:00.000Z');
    expect(day.endsAt().toISOString()).toBe('2026-10-25T23:00:00.000Z');
  });

  it('FR-26: Gegeben der 31.12.9999 als letzter möglicher Tag, dann endet auch er um 24:00 Ortszeit', () => {
    const day = new CalendarDay('9999-12-31');

    expect(day.startsAt().toISOString()).toBe('9999-12-30T23:00:00.000Z');
    expect(day.endsAt().toISOString()).toBe('9999-12-31T23:00:00.000Z');
  });

  it('FR-24: Gegeben 23:30 UTC am 23.11.2026, dann fällt der Zeitpunkt in Zürich auf den 24.11.', () => {
    expect(CalendarDay.containing(new Date('2026-11-23T23:30:00Z')).isoDate).toBe('2026-11-24');
    expect(CalendarDay.containing(new Date('2026-11-23T22:59:00Z')).isoDate).toBe('2026-11-23');
  });

  it('FR-24: Gegeben ein Tag, dann gehört 00:00 dazu, 24:00 aber schon zum nächsten Tag', () => {
    const day = new CalendarDay('2026-11-23');

    expect(day.contains(new Date('2026-11-22T23:00:00Z'))).toBe(true);
    expect(day.contains(new Date('2026-11-23T22:59:59Z'))).toBe(true);
    expect(day.contains(new Date('2026-11-23T23:00:00Z'))).toBe(false);
    expect(day.contains(new Date('2026-11-22T22:59:59Z'))).toBe(false);
  });

  it('AK-23.5: Gegeben der 23.11.2026, dann ist der vorherige Tag der 22.11. und der nächste der 24.11.', () => {
    const day = new CalendarDay('2026-11-23');

    expect(day.previous().isoDate).toBe('2026-11-22');
    expect(day.next().isoDate).toBe('2026-11-24');
  });

  it('AK-23.5: Gegeben ein Monats- oder Jahreswechsel, dann blättert er richtig', () => {
    expect(new CalendarDay('2026-12-31').next().isoDate).toBe('2027-01-01');
    expect(new CalendarDay('2027-01-01').previous().isoDate).toBe('2026-12-31');
    expect(new CalendarDay('2026-03-01').previous().isoDate).toBe('2026-02-28');
  });

  it('AK-23.5: Gegeben die Umstellung auf Sommerzeit, dann blättert er trotzdem um genau einen Tag', () => {
    expect(new CalendarDay('2026-03-28').next().isoDate).toBe('2026-03-29');
    expect(new CalendarDay('2026-03-29').next().isoDate).toBe('2026-03-30');
  });

  it('Wertobjekt: Gegeben zwei Tage mit demselben Datum, dann sind sie gleich', () => {
    const day = new CalendarDay('2026-11-23');

    expect(day.equals(new CalendarDay('2026-11-23'))).toBe(true);
    expect(day.equals(new CalendarDay('2026-11-24'))).toBe(false);
    expect(day.equals('2026-11-23')).toBe(false);
  });

  it('Wertobjekt: Gegeben ein geänderter Beginn, dann bleibt der Tag unverändert', () => {
    const day = new CalendarDay('2026-11-23');

    day.startsAt().setUTCHours(5);

    expect(day.startsAt().toISOString()).toBe('2026-11-22T23:00:00.000Z');
  });
});
