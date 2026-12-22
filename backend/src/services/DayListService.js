import { CalendarDay } from '../domain/timeEntries/CalendarDay.js';
import { DayList } from '../domain/timeEntries/DayList.js';

/**
 * Anwendungsfall Tagesliste (US-23). Den Hinweis auf eine offene Zeit (US-19) liefert der
 * OpenEntryReminderService.
 *
 * Er liest nur, er ändert nichts. Jede Methode erhält die ID des angemeldeten Benutzers
 * und sieht nur dessen Einträge, Projekte und Kunden (FR-01, NFR-06).
 * Die aktuelle Zeit kommt aus der Clock (AGENTS.md, Kapitel 3).
 */
export class DayListService {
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
   * Tagesliste eines Tages mit Kunde und Projekt pro Eintrag (US-23).
   *
   * @param {number} userId angemeldeter Benutzer
   * @param {string} [isoDate] Tag im Format JJJJ-MM-TT. Ohne Angabe gilt heute in Europe/Zurich.
   * @returns {Promise<{
   *   day: CalendarDay,
   *   totalMinutes: number,
   *   rows: Array<{
   *     entry: import('../domain/timeEntries/TimeEntry.js').TimeEntry,
   *     dayMinutes: number,
   *     durationMinutes: number,
   *     projectName: string,
   *     customerName: string,
   *     projectClosed: boolean,
   *   }>,
   * }>} rows nach Beginn sortiert (AK-23.1). dayMinutes ist der Anteil dieses Tages (AK-23.3),
   *   durationMinutes die ganze Dauer. projectClosed sperrt das Ändern und Löschen (FR-16)
   * @throws {ValidationError} mit field "date", wenn das Datum ungültig ist (NFR-02)
   */
  async dayList(userId, isoDate) {
    const now = this.#clock.now();
    const day = this.#dayFor(isoDate, now);
    const entries = await this.#entriesAround(userId, day);
    const list = new DayList({ day, entries, now });

    const projects = new ProjectLookup(userId, this.#projectRepository, this.#customerRepository);
    const rows = [];
    for (const entry of list.entries()) {
      const project = await projects.find(entry.projectId);
      rows.push({
        entry, dayMinutes: list.minutesOf(entry), durationMinutes: list.durationOf(entry), ...project,
      });
    }

    return { day, totalMinutes: list.totalMinutes(), rows };
  }

  #dayFor(isoDate, now) {
    if (isoDate === undefined) {
      return CalendarDay.containing(now);
    }
    return new CalendarDay(isoDate);
  }

  /**
   * Einträge aus dem Suchfenster des Tages und dazu die offene Zeit.
   * Diese kann länger als 24 Stunden laufen und vor dem Suchfenster beginnen (A-18).
   */
  async #entriesAround(userId, day) {
    const { from, to } = DayList.searchWindow(day);
    const entries = await this.#timeEntryRepository.listStartingBetween(userId, from, to);
    const open = await this.#timeEntryRepository.findOpen(userId);
    if (open !== null && !entries.some((entry) => entry.id === open.id)) {
      entries.push(open);
    }
    return entries;
  }
}

/**
 * Sucht die Angaben zum Projekt eines Eintrags und merkt sie sich.
 * So lädt die Tagesliste jedes Projekt und jeden Kunden nur einmal.
 */
class ProjectLookup {
  #userId;
  #projectRepository;
  #customerRepository;
  #detailsByProjectId = new Map();

  constructor(userId, projectRepository, customerRepository) {
    this.#userId = userId;
    this.#projectRepository = projectRepository;
    this.#customerRepository = customerRepository;
  }

  /**
   * @param {number} projectId
   * @returns {Promise<{ projectName: string, customerName: string, projectClosed: boolean }>}
   */
  async find(projectId) {
    if (!this.#detailsByProjectId.has(projectId)) {
      this.#detailsByProjectId.set(projectId, await this.#load(projectId));
    }
    return this.#detailsByProjectId.get(projectId);
  }

  async #load(projectId) {
    const project = await this.#projectRepository.findById(this.#userId, projectId);
    if (project === null) {
      // Ein Eintrag ohne Projekt widerspricht dem Fremdschlüssel in der Datenbank.
      throw new Error(`Projekt ${projectId} zum Zeiteintrag fehlt.`);
    }
    const customer = await this.#customerRepository.findById(this.#userId, project.customerId);
    if (customer === null) {
      throw new Error(`Kunde ${project.customerId} zum Projekt ${projectId} fehlt.`);
    }
    return { projectName: project.name, customerName: customer.displayName(), projectClosed: project.isClosed() };
  }
}
