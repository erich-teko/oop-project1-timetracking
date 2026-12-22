import { CalendarDay } from './CalendarDay.js';
import { MAX_DURATION_MINUTES } from './TimeRange.js';

const MS_PER_MINUTE = 60 * 1000;

/**
 * Tagesliste eines Benutzers (US-23).
 *
 * - In der Liste stehen die Einträge, die an diesem Tag beginnen, sortiert nach Beginn (AK-23.1, FR-24).
 * - Die Tagessumme zählt die Minuten aller Einträge, die in den Tag fallen. Ein Eintrag vom Vortag
 *   über Mitternacht zählt mit seinem Teil ab 00:00, steht aber nicht in der Liste (AK-23.3).
 * - Eine laufende Zeit zählt bis jetzt (AK-23.4, Annahme A-18).
 *
 * Massgebend ist der Tag in Europe/Zurich (FR-26). Die Klasse lädt nichts selbst.
 * Der Service übergibt ihr die Einträge aus searchWindow() und die offene Zeit.
 */
export class DayList {
  #day;
  #entries;
  #now;

  /**
   * @param {object} values
   * @param {CalendarDay} values.day angezeigter Tag
   * @param {import('./TimeEntry.js').TimeEntry[]} values.entries Einträge des Benutzers rund um den Tag.
   *   Einträge an anderen Tagen stören nicht, sie zählen 0 Minuten.
   * @param {Date} values.now aktuelle Zeit für eine laufende Zeit
   */
  constructor({ day, entries, now }) {
    if (!(day instanceof CalendarDay)) {
      throw new TypeError('day muss ein CalendarDay sein.');
    }
    if (!Array.isArray(entries)) {
      throw new TypeError('entries muss eine Liste von Zeiteinträgen sein.');
    }
    if (!(now instanceof Date)) {
      throw new TypeError('now muss ein Zeitpunkt sein.');
    }

    this.#day = day;
    this.#entries = [...entries];
    this.#now = new Date(now.getTime());
    Object.freeze(this);
  }

  /**
   * Zeitraum, in dem ein Eintrag beginnen muss, um in den Tag zu reichen.
   *
   * Ein abgeschlossener Eintrag dauert höchstens 24 Stunden (FR-23).
   * Beginnt er mehr als 24 Stunden vor 00:00, endet er spätestens um 00:00 und zählt nicht mehr.
   * Eine offene Zeit kann länger laufen. Sie lädt der Service darum zusätzlich.
   *
   * @param {CalendarDay} day
   * @returns {{ from: Date, to: Date }} from inklusive, to exklusive
   */
  static searchWindow(day) {
    const from = new Date(day.startsAt().getTime() - MAX_DURATION_MINUTES * MS_PER_MINUTE);
    return { from, to: day.endsAt() };
  }

  /** @returns {CalendarDay} */
  get day() {
    return this.#day;
  }

  /**
   * Einträge, die an diesem Tag beginnen, nach Beginn sortiert (AK-23.1).
   * Bei gleichem Beginn entscheidet die ID, damit die Reihenfolge immer gleich ist.
   * @returns {import('./TimeEntry.js').TimeEntry[]}
   */
  entries() {
    return this.#entries
      .filter((entry) => this.#day.contains(entry.range.start))
      .sort(byStartThenId);
  }

  /**
   * Ganze Dauer eines Eintrags, auch über Mitternacht hinaus. Eine laufende Zeit zählt bis jetzt (A-18).
   * @param {import('./TimeEntry.js').TimeEntry} entry
   * @returns {number} Minuten
   */
  durationOf(entry) {
    return entry.range.durationMinutes(this.#now);
  }

  /**
   * Tagessumme: alle Minuten zwischen 00:00 und 24:00 dieses Tages (AK-23.2, AK-23.3, FR-24).
   * @returns {number} Minuten
   */
  totalMinutes() {
    const from = this.#day.startsAt();
    const to = this.#day.endsAt();
    let total = 0;
    for (const entry of this.#entries) {
      total += entry.range.minutesWithin(from, to, this.#now);
    }
    return total;
  }
}

function byStartThenId(a, b) {
  const byStart = a.range.start - b.range.start;
  if (byStart !== 0) {
    return byStart;
  }
  return a.id - b.id;
}
