import { calendarDateKey, formatLocalTime } from '../domain/timeEntries/timeEntryCalendar.js';

/**
 * Beginn und Ende einer Zeitspanne als lokale Werte in Europe/Zurich für die Antworten der API (FR-26, ADR-05).
 * Bei einer laufenden Zeit sind endDate und endTime null (AK-23.4).
 *
 * @param {import('../domain/timeEntries/TimeRange.js').TimeRange} range
 * @returns {{ startDate: string, startTime: string, endDate: string | null, endTime: string | null }}
 *   zum Beispiel startDate "2026-11-23" und startTime "08:00"
 */
export function toLocalRange({ start, end }) {
  let endDate = null;
  let endTime = null;
  if (end !== null) {
    endDate = calendarDateKey(end);
    endTime = formatLocalTime(end);
  }

  return { startDate: calendarDateKey(start), startTime: formatLocalTime(start), endDate, endTime };
}
