import { describe, expect, it } from 'vitest';
import { instantFromLocal } from '../../../src/domain/timeEntries/localDateTime.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';
import { captureError } from '../../support/captureError.js';

const instant = (date, time) => instantFromLocal(date, time, 'start').toISOString();

describe('instantFromLocal (#63)', () => {
  it('FR-26: rechnet Ortszeit in Europe/Zurich im Winter und im Sommer um', () => {
    expect(instant('2026-11-23', '09:00')).toBe('2026-11-23T08:00:00.000Z');
    expect(instant('2026-07-01', '09:00')).toBe('2026-07-01T07:00:00.000Z');
    expect(instant('2026-11-24', '00:00')).toBe('2026-11-23T23:00:00.000Z');
    expect(instant('2026-11-23', '23:59')).toBe('2026-11-23T22:59:00.000Z');
  });

  it('FR-26: rechnet am Tag der Umstellung vor und nach dem Wechsel richtig', () => {
    expect(instant('2026-03-29', '01:59')).toBe('2026-03-29T00:59:00.000Z');
    expect(instant('2026-03-29', '03:00')).toBe('2026-03-29T01:00:00.000Z');
    expect(instant('2026-10-25', '01:59')).toBe('2026-10-24T23:59:00.000Z');
    expect(instant('2026-10-25', '03:00')).toBe('2026-10-25T02:00:00.000Z');
  });

  it('FR-26: lehnt eine Uhrzeit ab, die es bei der Umstellung auf Sommerzeit nicht gibt', () => {
    const error = captureError(() => instantFromLocal('2026-03-29', '02:30', 'end'));
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe('endTime');
    expect(error.message).toBe('Diese Uhrzeit gibt es wegen der Umstellung auf Sommerzeit nicht.');
  });

  it('A-19 / FR-26: nimmt bei der Umstellung auf Winterzeit die erste der beiden gleichen Uhrzeiten', () => {
    expect(instant('2026-10-25', '02:30')).toBe('2026-10-25T00:30:00.000Z');
  });

  it.each([undefined, null, 900, '', '9:00', '24:00', '09:60', '09:00:00'])('NFR-02: lehnt die Uhrzeit %s ab', (time) => {
    const error = captureError(() => instantFromLocal('2026-11-23', time, 'start'));
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe('startTime');
  });

  it.each([undefined, '23.11.2026', '2026-02-30'])('NFR-02: lehnt das Datum %s ab und nennt das Feld', (date) => {
    const error = captureError(() => instantFromLocal(date, '09:00', 'start'));
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe('startDate');
  });
});
