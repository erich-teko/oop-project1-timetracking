import { CalendarDay } from '../domain/timeEntries/CalendarDay.js';
import { CalendarWeek } from '../domain/timeEntries/CalendarWeek.js';
import { WeekReport } from '../domain/timeEntries/WeekReport.js';

/**
 * Anwendungsfall Wochenauswertung (US-24).
 *
 * Er liest nur, er ändert nichts. Er erhält die ID des angemeldeten Benutzers
 * und sieht nur dessen Einträge, Projekte und Kunden (FR-01, NFR-06).
 * Die aktuelle Zeit kommt aus der Clock (AGENTS.md, Kapitel 3).
 */
export class WeekReportService {
  #timeEntryRepository;
  #projectRepository;
  #customerRepository;
  #clock;

  /**
   * @param {{
   *   timeEntryRepository: { listStartingBetween: Function, findOpen: Function },
   *   projectRepository: { findById: Function },
   *   customerRepository: { findById: Function },
   *   clock: import('../domain/clock/Clock.js').Clock,
   * }} dependencies
   */
  constructor({ timeEntryRepository, projectRepository, customerRepository, clock }) {
    this.#timeEntryRepository = timeEntryRepository;
    this.#projectRepository = projectRepository;
    this.#customerRepository = customerRepository;
    this.#clock = clock;
  }

  /**
   * Auswertung der Woche, in die ein Tag fällt.
   *
   * @param {number} userId angemeldeter Benutzer
   * @param {string} [isoDate] beliebiger Tag der Woche im Format JJJJ-MM-TT.
   *   Ohne Angabe gilt die aktuelle Woche in Europe/Zurich (A-23).
   * @returns {Promise<{
   *   week: CalendarWeek,
   *   totalMinutes: number,
   *   days: Array<{ day: CalendarDay, minutes: number }>,
   *   projects: Array<{ projectId: number, projectName: string, customerName: string, minutes: number }>,
   * }>} days von Montag bis Sonntag (AK-24.1), projects mit der meisten Zeit zuerst (AK-24.2, A-23)
   * @throws {ValidationError} mit field "date", wenn das Datum ungültig ist (NFR-02)
   */
  async weekReport(userId, isoDate) {
    const now = this.#clock.now();
    const week = new CalendarWeek(this.#dayFor(isoDate, now));
    const entries = await this.#entriesAround(userId, week);
    const report = new WeekReport({ week, entries, now });

    const projects = await Promise.all(
      report.projectTotals().map((total) => this.#withNames(userId, total)),
    );
    projects.sort(byMinutesThenName);

    return { week, totalMinutes: report.totalMinutes(), days: report.dayTotals(), projects };
  }

  #dayFor(isoDate, now) {
    if (isoDate === undefined) {
      return CalendarDay.containing(now);
    }
    return new CalendarDay(isoDate);
  }

  /**
   * Einträge aus dem Suchfenster der Woche und dazu die offene Zeit.
   * Diese kann länger als 24 Stunden laufen und vor dem Suchfenster beginnen (A-18).
   */
  async #entriesAround(userId, week) {
    const { from, to } = WeekReport.searchWindow(week);
    const entries = await this.#timeEntryRepository.listStartingBetween(userId, from, to);
    const open = await this.#timeEntryRepository.findOpen(userId);
    if (open !== null && !entries.some((entry) => entry.id === open.id)) {
      entries.push(open);
    }
    return entries;
  }

  async #withNames(userId, { projectId, minutes }) {
    const project = await this.#projectRepository.findById(userId, projectId);
    if (project === null) {
      // Ein Eintrag ohne Projekt widerspricht dem Fremdschlüssel in der Datenbank.
      throw new Error(`Projekt ${projectId} zum Zeiteintrag fehlt.`);
    }
    const customer = await this.#customerRepository.findById(userId, project.customerId);
    if (customer === null) {
      throw new Error(`Kunde ${project.customerId} zum Projekt ${projectId} fehlt.`);
    }
    return { projectId, projectName: project.name, customerName: customer.displayName(), minutes };
  }
}

/** Bei gleicher Zeit entscheiden Kunde, Projekt und ID, damit die Reihenfolge immer gleich ist. */
function byMinutesThenName(a, b) {
  return b.minutes - a.minutes
    || a.customerName.localeCompare(b.customerName, 'de-CH')
    || a.projectName.localeCompare(b.projectName, 'de-CH')
    || a.projectId - b.projectId;
}
