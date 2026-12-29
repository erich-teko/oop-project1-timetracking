import { NotFoundError } from '../domain/errors/NotFoundError.js';
import { ProjectBudget } from '../domain/projects/ProjectBudget.js';
import { ProjectReport } from '../domain/timeEntries/ProjectReport.js';
import { ReportPeriod } from '../domain/timeEntries/ReportPeriod.js';

const PROJECT_NOT_FOUND_MESSAGE = 'Projekt nicht gefunden.';

/**
 * Anwendungsfall Projektauswertung für einen Zeitraum (US-25).
 *
 * Er liest nur, er ändert nichts. Er erhält die ID des angemeldeten Benutzers
 * und sieht nur dessen Einträge, Projekte und Kunden (FR-01, NFR-06).
 * Auch abgeschlossene Projekte lassen sich auswerten (A-25).
 * Die aktuelle Zeit kommt aus der Clock (AGENTS.md, Kapitel 3).
 */
export class ProjectReportService {
  #timeEntryRepository;
  #projectRepository;
  #customerRepository;
  #clock;

  /**
   * @param {{
   *   timeEntryRepository: { list: Function },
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
   * Auswertung eines Projekts vom Von-Datum bis und mit Bis-Datum.
   *
   * Die Summe des Zeitraums und die gesamte Ist-Zeit entstehen aus derselben Abfrage und demselben Zeitpunkt.
   * Sonst passen sie nicht zusammen, wenn dazwischen eine Zeit gespeichert wird.
   *
   * @param {number} userId angemeldeter Benutzer
   * @param {{ projectId: number, from: string, to: string }} selection Von- und Bis-Datum im Format JJJJ-MM-TT
   * @returns {Promise<{
   *   project: import('../domain/projects/Project.js').Project,
   *   customerName: string,
   *   budget: ProjectBudget,
   *   period: ReportPeriod,
   *   totalMinutes: number,
   *   rows: Array<{
   *     entry: import('../domain/timeEntries/TimeEntry.js').TimeEntry,
   *     periodMinutes: number,
   *     durationMinutes: number,
   *   }>,
   * }>} budget gilt für das ganze Projekt (AK-25.2), totalMinutes nur für den Zeitraum (AK-25.1).
   *   rows nach Beginn sortiert. periodMinutes ist der Anteil am Zeitraum (AK-25.4), durationMinutes die ganze Dauer.
   * @throws {import('../domain/errors/ValidationError.js').ValidationError} mit field "from" oder "to",
   *   wenn ein Datum ungültig ist oder das Bis-Datum vor dem Von-Datum liegt (NFR-02, AK-25.3)
   * @throws {NotFoundError} wenn das Projekt fehlt oder einem anderen Benutzer gehört (NFR-06)
   */
  async projectReport(userId, { projectId, from, to }) {
    const period = ReportPeriod.fromIsoDates(from, to);
    const now = this.#clock.now();
    const project = await this.#loadProject(userId, projectId);
    const customer = await this.#loadCustomer(userId, project);
    const entries = await this.#timeEntryRepository.list(userId);

    const report = new ProjectReport({ period, projectId: project.id, entries, now });
    const rows = report.entries().map((entry) => ({
      entry,
      periodMinutes: report.minutesOf(entry),
      durationMinutes: report.durationOf(entry),
    }));

    return {
      project,
      customerName: customer.displayName(),
      budget: new ProjectBudget({ project, entries, now }),
      period,
      totalMinutes: report.totalMinutes(),
      rows,
    };
  }

  async #loadProject(userId, projectId) {
    const project = await this.#projectRepository.findById(userId, projectId);
    if (project === null) {
      throw new NotFoundError(PROJECT_NOT_FOUND_MESSAGE);
    }
    return project;
  }

  async #loadCustomer(userId, project) {
    const customer = await this.#customerRepository.findById(userId, project.customerId);
    if (customer === null) {
      // Ein Projekt ohne Kunde widerspricht dem Fremdschlüssel in der Datenbank.
      throw new Error(`Kunde ${project.customerId} zum Projekt ${project.id} fehlt.`);
    }
    return customer;
  }
}
