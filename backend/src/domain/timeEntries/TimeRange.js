import { ValidationError } from '../errors/ValidationError.js';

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
      if (minutes <= 0) throw new ValidationError('Das Ende muss nach dem Beginn liegen (mindestens 1 Minute).', { field: 'end' });
      if (minutes > MINUTES_PER_DAY) throw new ValidationError('Ein Zeiteintrag darf höchstens 24 Stunden dauern.', { field: 'end' });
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

  subtract(other, now) {
    if (!this.overlaps(other, now)) return [this];
    const remaining = [];
    const otherEnd = other.#effectiveEnd(now);
    const end = this.#effectiveEnd(now);
    if (this.#startMs < other.#startMs) remaining.push(new TimeRange(this.start, other.start));
    if (otherEnd < end) remaining.push(new TimeRange(new Date(otherEnd), this.end));
    return remaining;
  }

  #effectiveEnd(now) {
    return this.#endMs ?? minuteTimestamp(now, 'now');
  }
}

function minuteTimestamp(value, field) {
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
    throw new ValidationError('Bitte einen gültigen Zeitpunkt angeben.', { field });
  }
  return Math.floor(value.getTime() / MS_PER_MINUTE) * MS_PER_MINUTE;
}
