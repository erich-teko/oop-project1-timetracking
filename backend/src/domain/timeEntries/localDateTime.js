import { ValidationError } from '../errors/ValidationError.js';
import { CalendarDay } from './CalendarDay.js';
import { formatLocalTime } from './timeEntryCalendar.js';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const INVALID_TIME_MESSAGE = 'Bitte eine gültige Uhrzeit im Format HH:MM angeben.';
const MISSING_TIME_MESSAGE = 'Diese Uhrzeit gibt es wegen der Umstellung auf Sommerzeit nicht.';
const MS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;

/** Am Tag der Zeitumstellung liegt eine Uhrzeit eine Stunde früher oder später als sonst. */
const CLOCK_CHANGE_SHIFTS_IN_MINUTES = [-MINUTES_PER_HOUR, 0, MINUTES_PER_HOUR];

/**
 * Zeitpunkt zu einem Datum und einer Uhrzeit in Europe/Zurich (FR-26, ADR-05).
 * Gibt es die Uhrzeit bei der Umstellung auf Winterzeit zweimal, gilt die erste (A-19).
 *
 * @param {string} isoDate Datum im Format JJJJ-MM-TT
 * @param {string} time Uhrzeit im Format HH:MM
 * @param {'start' | 'end'} boundary Beginn oder Ende. Ein Fehler nennt damit das Feld, zum Beispiel "startTime".
 * @returns {Date}
 * @throws {ValidationError} wenn es Datum oder Uhrzeit nicht gibt
 */
export function instantFromLocal(isoDate, time, boundary) {
  const day = calendarDayForField(isoDate, `${boundary}Date`);
  const field = `${boundary}Time`;
  const minutes = minutesSinceMidnight(time, field);
  const instant = CLOCK_CHANGE_SHIFTS_IN_MINUTES
    .map((shift) => new Date(day.startsAt().getTime() + (minutes + shift) * MS_PER_MINUTE))
    .find((candidate) => day.contains(candidate) && formatLocalTime(candidate) === time);
  if (instant === undefined) throw new ValidationError(MISSING_TIME_MESSAGE, { field });
  return instant;
}

/** Zerlegt "HH:MM" in Minuten seit 00:00. */
function minutesSinceMidnight(time, field) {
  if (typeof time !== 'string' || !TIME_PATTERN.test(time)) {
    throw new ValidationError(INVALID_TIME_MESSAGE, { field });
  }
  const [hours, minutes] = time.split(':').map(Number);
  return hours * MINUTES_PER_HOUR + minutes;
}

/**
 * Kalendertag für ein bestimmtes Eingabefeld.
 * CalendarDay kennt nur das Feld "date". Manche Formulare haben zwei Datumsfelder.
 *
 * @param {string} isoDate Datum im Format JJJJ-MM-TT
 * @param {string} field Name des Eingabefelds, zum Beispiel "startDate" oder "from"
 * @returns {CalendarDay}
 * @throws {ValidationError} mit diesem Feld, wenn das Datum fehlt oder es nicht gibt (NFR-03)
 */
export function calendarDayForField(isoDate, field) {
  try {
    return new CalendarDay(isoDate);
  } catch (error) {
    if (error instanceof ValidationError) throw new ValidationError(error.message, { field, cause: error });
    throw error;
  }
}
