import { ValidationError } from '../errors/ValidationError.js';
import { isSameCalendarDay } from './timeEntryCalendar.js';

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_DAY = 24 * 60;

export class TimeRange {
  #startMs;
  #endMs;

  constructor(start, end = null) {
    this.#startMs = minuteTimestamp(start, 'start');
    this.#endMs = end === null ? null : minuteTimestamp(end, 'end');

    if (this.#endMs !== null) {
      const minutes = this.durationMinutes();
      if (minutes <= 0) throw new ValidationError('Ende muss nach dem Beginn liegen', { field: 'end' });
      if (minutes > MINUTES_PER_DAY) throw new ValidationError('Ein Eintrag darf höchstens 24 Stunden dauern', { field: 'end' });
    }
    Object.freeze(this);
  }

  get start() { return new Date(this.#startMs); }
  get end() { return this.isOpen() ? null : new Date(this.#endMs); }
  isOpen() { return this.#endMs === null; }

  durationMinutes(now) {
    return Math.max(0, (this.#effectiveEnd(now) - this.#startMs) / MS_PER_MINUTE);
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
