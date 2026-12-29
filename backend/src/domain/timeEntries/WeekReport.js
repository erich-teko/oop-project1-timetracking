import { CalendarWeek } from './CalendarWeek.js';
import { DayList } from './DayList.js';

/**
 * Wochenauswertung eines Benutzers (US-24).
 *
 * - Summe pro Wochentag und für die ganze Woche (AK-24.1).
 * - Summe pro Projekt (AK-24.2). Projekte ohne Zeit in dieser Woche fehlen (A-23).
 * - Ein Eintrag über Mitternacht zählt an jedem Tag mit seinem Teil, auch am Wechsel der Woche (AK-24.3, FR-24).
 * - Eine laufende Zeit zählt bis jetzt (A-18).
 *
 * Die Klasse lädt nichts selbst. Der Service übergibt ihr die Einträge aus searchWindow() und die offene Zeit.
 */
export class WeekReport {
  #week;
  #entries;
  #now;

  /**
   * @param {object} values
   * @param {CalendarWeek} values.week angezeigte Woche
   * @param {import('./TimeEntry.js').TimeEntry[]} values.entries Einträge des Benutzers rund um die Woche.
   *   Einträge ausserhalb der Woche stören nicht, sie zählen 0 Minuten.
   * @param {Date} values.now aktuelle Zeit für eine laufende Zeit
   */
  constructor({ week, entries, now }) {
    if (!(week instanceof CalendarWeek)) {
      throw new TypeError('week muss eine CalendarWeek sein.');
    }
    if (!Array.isArray(entries)) {
      throw new TypeError('entries muss eine Liste von Zeiteinträgen sein.');
    }
    if (!(now instanceof Date)) {
      throw new TypeError('now muss ein Zeitpunkt sein.');
    }

    this.#week = week;
    this.#entries = [...entries];
    this.#now = new Date(now.getTime());
    Object.freeze(this);
  }

  /**
   * Zeitraum, in dem ein Eintrag beginnen muss, um in die Woche zu reichen.
   * Er beginnt wie das Suchfenster des Montags, also 24 Stunden früher (FR-23).
   * Eine offene Zeit kann länger laufen. Sie lädt der Service darum zusätzlich.
   *
   * @param {CalendarWeek} week
   * @returns {{ from: Date, to: Date }} from inklusive, to exklusive
   */
  static searchWindow(week) {
    const { from } = DayList.searchWindow(week.monday);
    return { from, to: week.endsAt() };
  }

  /** @returns {CalendarWeek} */
  get week() {
    return this.#week;
  }

  /**
   * Summe pro Wochentag von Montag bis Sonntag, auch für Tage ohne Zeit (AK-24.1).
   * @returns {Array<{ day: import('./CalendarDay.js').CalendarDay, minutes: number }>}
   */
  dayTotals() {
    return this.#week.days.map((day) => ({
      day,
      minutes: this.#minutesBetween(this.#entries, day.startsAt(), day.endsAt()),
    }));
  }

  /**
   * Summe pro Projekt, nur Projekte mit Zeit in dieser Woche (AK-24.2, A-23).
   * @returns {Array<{ projectId: number, minutes: number }>}
   */
  projectTotals() {
    const entriesByProject = Map.groupBy(this.#entries, (entry) => entry.projectId);
    return [...entriesByProject]
      .map(([projectId, entries]) => ({ projectId, minutes: this.#minutesInWeek(entries) }))
      .filter(({ minutes }) => minutes > 0);
  }

  /** @returns {number} Wochensumme in Minuten (AK-24.1) */
  totalMinutes() {
    return this.#minutesInWeek(this.#entries);
  }

  #minutesInWeek(entries) {
    return this.#minutesBetween(entries, this.#week.startsAt(), this.#week.endsAt());
  }

  #minutesBetween(entries, from, to) {
    let total = 0;
    for (const entry of entries) {
      total += entry.range.minutesWithin(from, to, this.#now);
    }
    return total;
  }
}
