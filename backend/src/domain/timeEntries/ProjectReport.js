import { byStartThenId } from './DayList.js';
import { ReportPeriod } from './ReportPeriod.js';

/**
 * Auswertung eines Projekts für einen Zeitraum, als Nachweis für den Kunden (US-25).
 *
 * - In der Auswertung stehen alle Einträge des Projekts, die in den Zeitraum fallen, und deren Summe (AK-25.1).
 * - Jeder Eintrag zählt nur mit den Minuten im Zeitraum. Das gilt am Von-Datum und am Bis-Datum (AK-25.4, FR-24).
 * - Eine laufende Zeit zählt bis jetzt (A-18).
 *
 * Die gesamte Ist-Zeit und den Budgetverbrauch berechnet ProjectBudget (AK-25.2).
 * Die Klasse lädt nichts selbst. Der Service übergibt ihr die Einträge.
 */
export class ProjectReport {
  #period;
  #entries;
  #now;

  /**
   * @param {object} values
   * @param {ReportPeriod} values.period ausgewerteter Zeitraum
   * @param {number} values.projectId ausgewertetes Projekt
   * @param {import('./TimeEntry.js').TimeEntry[]} values.entries Einträge des Benutzers.
   *   Einträge anderer Projekte und ausserhalb des Zeitraums stören nicht, sie zählen nicht.
   * @param {Date} values.now aktuelle Zeit für eine laufende Zeit
   */
  constructor({ period, projectId, entries, now }) {
    if (!(period instanceof ReportPeriod)) {
      throw new TypeError('period muss eine ReportPeriod sein.');
    }
    if (!Number.isSafeInteger(projectId)) {
      throw new TypeError('projectId muss eine ganze Zahl sein.');
    }
    if (!Array.isArray(entries)) {
      throw new TypeError('entries muss eine Liste von Zeiteinträgen sein.');
    }
    if (!(now instanceof Date)) {
      throw new TypeError('now muss ein Zeitpunkt sein.');
    }

    this.#period = period;
    this.#entries = entries.filter((entry) => entry.projectId === projectId);
    this.#now = new Date(now.getTime());
    Object.freeze(this);
  }

  /** @returns {ReportPeriod} */
  get period() {
    return this.#period;
  }

  /**
   * Einträge des Projekts, die in den Zeitraum fallen, nach Beginn sortiert (AK-25.1).
   * Eine eben gestartete Zeit steht auch mit 0 Minuten in der Liste, wie in der Tagesliste.
   * Endet ein Eintrag genau am Von-Datum um 00:00, fehlt er.
   * @returns {import('./TimeEntry.js').TimeEntry[]}
   */
  entries() {
    return this.#entries
      .filter((entry) => this.#period.contains(entry.range.start) || this.minutesOf(entry) > 0)
      .sort(byStartThenId);
  }

  /**
   * Anteil eines Eintrags am Zeitraum (AK-25.4, FR-24).
   * @param {import('./TimeEntry.js').TimeEntry} entry
   * @returns {number} Minuten
   */
  minutesOf(entry) {
    return entry.range.minutesWithin(this.#period.startsAt(), this.#period.endsAt(), this.#now);
  }

  /**
   * Ganze Dauer eines Eintrags, auch über den Zeitraum hinaus. Eine laufende Zeit zählt bis jetzt (A-18).
   * @param {import('./TimeEntry.js').TimeEntry} entry
   * @returns {number} Minuten
   */
  durationOf(entry) {
    return entry.range.durationMinutes(this.#now);
  }

  /** @returns {number} Summe des Zeitraums in Minuten (AK-25.1) */
  totalMinutes() {
    let total = 0;
    for (const entry of this.#entries) {
      total += this.minutesOf(entry);
    }
    return total;
  }
}
