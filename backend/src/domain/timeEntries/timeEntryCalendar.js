/** Massgebende Zeitzone mit Sommer- und Winterzeit (FR-26). */
export const TIME_ZONE = 'Europe/Zurich';

const CALENDAR_DATE_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const LOCAL_DATE_TIME_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function isSameCalendarDay(firstDate, secondDate) {
  return calendarDateKey(firstDate) === calendarDateKey(secondDate);
}

export function formatCalendarDate(date) {
  const { day, month, year } = calendarDateParts(date);
  return `${day}.${month}.${year}`;
}

/**
 * Kalendertag eines Zeitpunkts in Europe/Zurich (FR-26).
 * @param {Date} date
 * @returns {string} zum Beispiel "2026-11-23"
 */
export function calendarDateKey(date) {
  const { year, month, day } = calendarDateParts(date);
  return `${year}-${month}-${day}`;
}

/**
 * Uhrzeit eines Zeitpunkts in Europe/Zurich im Format HH:MM, 24 Stunden (FR-26, NFR-08).
 * @param {Date} date
 * @returns {string} zum Beispiel "17:00"
 */
export function formatLocalTime(date) {
  const { hour, minute } = localDateTimeParts(date);
  return `${hour}:${minute}`;
}

/**
 * Jahr, Monat, Tag, Stunde und Minute eines Zeitpunkts in Europe/Zurich, je als Text mit führender Null.
 * @param {Date} date
 * @returns {{ year: string, month: string, day: string, hour: string, minute: string }}
 */
export function localDateTimeParts(date) {
  return partsOf(LOCAL_DATE_TIME_FORMAT, date);
}

function calendarDateParts(date) {
  return partsOf(CALENDAR_DATE_FORMAT, date);
}

function partsOf(format, date) {
  return Object.fromEntries(
    format.formatToParts(date).map(({ type, value }) => [type, value]),
  );
}
