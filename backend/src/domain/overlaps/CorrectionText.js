import { formatCalendarDate, formatLocalTime, isSameCalendarDay } from '../timeEntries/timeEntryCalendar.js';

/** So heisst das Ende einer laufenden Zeit im Korrekturvorschlag. */
const OPEN_END_TEXT = 'läuft';

/**
 * Schreibt die Zeiten einer Korrektur für den Benutzer.
 * Liegt eine der Zeiten nicht am Tag der bearbeiteten Zeit, tragen alle Zeiten ein Datum (FR-24),
 * im Format TT.MM.JJJJ (NFR-08).
 * Sonst nur die Uhrzeit, wie in den Beispielen von L2.
 */
export class CorrectionText {
  #withDate;

  /**
   * @param {Date} referenceDay Beginn der bearbeiteten Zeit
   * @param {Array<Date | null>} times alle Zeiten, die der Text nennt. null steht für "läuft".
   */
  constructor(referenceDay, times) {
    this.#withDate = times.some((time) => time !== null && !isSameCalendarDay(time, referenceDay));
  }

  /** @param {Date | null} time */
  time(time) {
    if (time === null) return OPEN_END_TEXT;
    const clockTime = formatLocalTime(time);
    if (this.#withDate) {
      return `${formatCalendarDate(time)} ${clockTime}`;
    }
    return clockTime;
  }

  /** @param {{ start: Date, end: Date | null }} range zum Beispiel eine TimeRange */
  range({ start, end }) {
    return `${this.time(start)}–${this.time(end)}`;
  }
}
