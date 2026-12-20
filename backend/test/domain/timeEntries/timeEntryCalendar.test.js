import { describe, expect, it } from 'vitest';
import {
  calendarDateKey,
  formatCalendarDate,
  formatLocalTime,
} from '../../../src/domain/timeEntries/timeEntryCalendar.js';

describe('timeEntryCalendar (#75)', () => {
  it('AK-19.1: Gegeben 16:00 UTC am 22.11.2026, dann ist es in Zürich 17:00', () => {
    const instant = new Date('2026-11-22T16:00:00Z');

    expect(formatLocalTime(instant)).toBe('17:00');
    expect(formatCalendarDate(instant)).toBe('22.11.2026');
  });

  it('FR-26 / NFR-08: Gegeben ein Sommertag, dann zeigt er die Sommerzeit im 24-Stunden-Format', () => {
    expect(formatLocalTime(new Date('2026-07-01T13:05:00Z'))).toBe('15:05');
  });

  it('NFR-08: Gegeben Mitternacht, dann zeigt er 00:00 und nicht 24:00', () => {
    expect(formatLocalTime(new Date('2026-11-22T23:00:00Z'))).toBe('00:00');
  });

  it('FR-26: Gegeben ein Zeitpunkt kurz nach Mitternacht Ortszeit, dann gehört er zum neuen Tag', () => {
    expect(calendarDateKey(new Date('2026-11-23T23:30:00Z'))).toBe('2026-11-24');
  });
});
