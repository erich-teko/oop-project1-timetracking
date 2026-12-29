import { ValidationError } from '../errors/ValidationError.js';
import { calendarDateKey, localDateTimeParts } from './timeEntryCalendar.js';

const INVALID_DATE_MESSAGE = 'Bitte ein gültiges Datum angeben.';
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;

/**
 * Ein Kalendertag in der Zeitzone Europe/Zurich (FR-26), zum Beispiel der 23.11.2026.
 *
 * Ein Tag dauert von 00:00 bis 24:00 Ortszeit.
 * Bei der Umstellung auf Sommerzeit sind das 23 Stunden, bei der Umstellung auf Winterzeit 25 Stunden.
 * Darum rechnet die Klasse nie mit festen 24 Stunden, sondern mit dem Beginn des nächsten Tages.
 *
 * Wertobjekt: unveränderlich, zwei Objekte mit demselben Datum sind gleich.
 */
export class CalendarDay {
  #isoDate;
  #startMs;

  /**
   * @param {string} isoDate Datum im Format JJJJ-MM-TT, zum Beispiel "2026-11-23"
   * @throws {ValidationError} mit field "date", wenn das Datum fehlt, falsch geschrieben ist oder es nicht gibt
   */
  constructor(isoDate) {
    const { year, month, day } = parseIsoDate(isoDate);
    this.#isoDate = isoDate;
    this.#startMs = midnightInZurich(year, month, day);
    Object.freeze(this);
  }

  /**
   * Tag, in den ein Zeitpunkt in Europe/Zurich fällt.
   * @param {Date} instant zum Beispiel die aktuelle Zeit aus der Clock
   * @returns {CalendarDay}
   */
  static containing(instant) {
    return new CalendarDay(calendarDateKey(instant));
  }

  /** @returns {string} das Datum im Format JJJJ-MM-TT */
  get isoDate() {
    return this.#isoDate;
  }

  /** @returns {Date} Beginn des Tages, 00:00 Ortszeit */
  startsAt() {
    return new Date(this.#startMs);
  }

  /**
   * Ende des Tages, 24:00 Ortszeit. Das ist der Beginn des nächsten Tages.
   * Er braucht kein CalendarDay für den nächsten Tag. So hat auch der 31.12.9999 ein Ende.
   * @returns {Date}
   */
  endsAt() {
    const { year, month, day } = parseIsoDate(this.#isoDate);
    return new Date(midnightInZurich(year, month, day + 1));
  }

  /** @returns {CalendarDay} der Tag davor (AK-23.5) */
  previous() {
    return this.#shiftedBy(-1);
  }

  /** @returns {CalendarDay} der Tag danach (AK-23.5) */
  next() {
    return this.#shiftedBy(1);
  }

  /**
   * @param {Date} instant
   * @returns {boolean} true, wenn der Zeitpunkt ab 00:00 und vor 24:00 dieses Tages liegt
   */
  contains(instant) {
    const time = instant.getTime();
    return time >= this.#startMs && time < this.endsAt().getTime();
  }

  /**
   * @param {CalendarDay} other
   * @returns {boolean} true bei gleichem Datum
   */
  equals(other) {
    return other instanceof CalendarDay && other.isoDate === this.#isoDate;
  }

  toString() {
    return this.#isoDate;
  }

  #shiftedBy(days) {
    const { year, month, day } = parseIsoDate(this.#isoDate);
    const shifted = new Date(Date.UTC(year, month - 1, day + days));
    return new CalendarDay(shifted.toISOString().slice(0, 10));
  }
}

/**
 * Zerlegt "JJJJ-MM-TT" in Zahlen und prüft, ob es den Tag gibt.
 * Den 30.02. rechnet Date.UTC in den 02.03. um. Daran erkennt die Prüfung ein Datum, das es nicht gibt.
 */
function parseIsoDate(isoDate) {
  if (typeof isoDate !== 'string') {
    throw new ValidationError(INVALID_DATE_MESSAGE, { field: 'date' });
  }

  const match = ISO_DATE_PATTERN.exec(isoDate);
  if (match === null) {
    throw new ValidationError(INVALID_DATE_MESSAGE, { field: 'date' });
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw new ValidationError(INVALID_DATE_MESSAGE, { field: 'date' });
  }
  return { year, month, day };
}

/**
 * Zeitpunkt von 00:00 Ortszeit in Europe/Zurich.
 *
 * Die Uhr wird in der Schweiz um 01:00 UTC umgestellt, nie um Mitternacht Ortszeit.
 * Die Funktion misst den Versatz um 23:00 UTC des Vortags. Das ist 00:00 oder 01:00 Ortszeit,
 * also nach einer Umstellung am Vortag und vor einer Umstellung am Tag selbst.
 * Dort gilt derselbe Versatz wie um 00:00. Ihn zieht sie von Mitternacht UTC ab.
 * Ein Tag nach dem Monatsende ist erlaubt. Den 32.12. rechnet Date.UTC in den 01.01. um.
 */
function midnightInZurich(year, month, day) {
  const midnightUtc = Date.UTC(year, month - 1, day);
  const measuredAt = new Date(midnightUtc - MS_PER_HOUR);
  return midnightUtc - zurichOffsetMs(measuredAt);
}

/** @returns {number} Versatz von Europe/Zurich gegenüber UTC in Millisekunden, z. B. 1 Stunde im Winter */
function zurichOffsetMs(instant) {
  const parts = localDateTimeParts(instant);
  const localAsUtc = Date.UTC(
    Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute),
  );
  const instantToMinute = Math.floor(instant.getTime() / MS_PER_MINUTE) * MS_PER_MINUTE;
  return localAsUtc - instantToMinute;
}
