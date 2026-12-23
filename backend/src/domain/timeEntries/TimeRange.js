import { ValidationError } from '../errors/ValidationError.js';
import { isSameCalendarDay } from './timeEntryCalendar.js';

const MS_PER_MINUTE = 60_000;
/** Höchstdauer eines abgeschlossenen Eintrags in Minuten (FR-23). */
export const MAX_DURATION_MINUTES = 24 * 60;

export class TimeRange {
  #startMs;
  #endMs;

  constructor(start, end = null) {
    this.#startMs = minuteTimestamp(start, 'start');
    this.#endMs = end === null ? null : minuteTimestamp(end, 'end');

    if (this.#endMs !== null) {
      const minutes = this.durationMinutes();
      if (minutes <= 0) throw new ValidationError('Ende muss nach dem Beginn liegen', { field: 'end' });
      if (minutes > MAX_DURATION_MINUTES) throw new ValidationError('Ein Eintrag darf höchstens 24 Stunden dauern', { field: 'end' });
    }
    Object.freeze(this);
  }

  get start() { return new Date(this.#startMs); }
  get end() { return this.isOpen() ? null : new Date(this.#endMs); }
  isOpen() { return this.#endMs === null; }

  /**
   * Ende der Zeitspanne. Eine offene Zeitspanne endet "jetzt" (FR-29).
   * @param {Date} [now] aktuelle Zeit, Pflicht bei einer offenen Zeitspanne
   * @returns {Date}
   */
  endAt(now) { return new Date(this.#effectiveEnd(now)); }

  durationMinutes(now) {
    return Math.max(0, (this.#effectiveEnd(now) - this.#startMs) / MS_PER_MINUTE);
  }

  /**
   * Minuten dieser Zeitspanne, die zwischen from und to liegen (FR-24).
   * Ein Eintrag über Mitternacht zählt so je seinen Teil zum Tag davor und zum Tag danach.
   * Eine offene Zeitspanne zählt bis now (Annahme A-18, wie FR-29).
   *
   * @param {Date} from Beginn des Ausschnitts, auf die ganze Minute, zum Beispiel 00:00 eines Tages
   * @param {Date} to Ende des Ausschnitts, auf die ganze Minute, zum Beispiel 24:00 eines Tages
   * @param {Date} [now] aktuelle Zeit, Pflicht bei einer offenen Zeitspanne
   * @returns {number} 0, wenn die Zeitspanne ganz ausserhalb liegt
   */
  minutesWithin(from, to, now) {
    const overlapStart = Math.max(this.#startMs, from.getTime());
    const overlapEnd = Math.min(this.#effectiveEnd(now), to.getTime());
    return Math.max(0, (overlapEnd - overlapStart) / MS_PER_MINUTE);
  }

  overlaps(other, now) {
    const end = this.#effectiveEnd(now);
    const otherEnd = other.#effectiveEnd(now);
    return end > this.#startMs && otherEnd > other.#startMs
      && this.#startMs < otherEnd && other.#startMs < end;
  }

  isOnSameCalendarDay(other) {
    return isSameCalendarDay(this.start, other.start);
  }

  #effectiveEnd(now) {
    if (this.#endMs === null && now === undefined) {
      throw new TypeError('now muss für eine offene Zeitspanne angegeben werden.');
    }
    return this.#endMs ?? minuteTimestamp(now, 'now');
  }
}

function minuteTimestamp(value, field) {
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
    throw new ValidationError('Bitte einen gültigen Zeitpunkt angeben.', { field });
  }
  return Math.floor(value.getTime() / MS_PER_MINUTE) * MS_PER_MINUTE;
}
