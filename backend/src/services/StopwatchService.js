import { BusinessRuleError } from '../domain/errors/BusinessRuleError.js';
import { NotFoundError } from '../domain/errors/NotFoundError.js';
import { TimeEntry } from '../domain/timeEntries/TimeEntry.js';

const NOTHING_RUNNING_MESSAGE = 'Es läuft keine Zeit';
const PROJECT_NOT_FOUND_MESSAGE = 'Projekt nicht gefunden.';

/** Meldung pro Ausgang einer beendeten Zeit (AK-14.2, AK-15.2). Die Ausgänge liefert das Repository. */
const FINISHED_MESSAGES = Object.freeze({
  stopped: (projectName) => `${projectName} gestoppt`,
  discarded: () => 'Zeit unter einer Minute wurde verworfen',
});

/**
 * Anwendungsfälle der Stoppuhr: Zeit starten (US-14) und stoppen (US-15).
 *
 * Die Regeln prüft die Domäne, das Repository speichert in einer Transaktion.
 * Fremde Projekte ergeben "nicht gefunden" (FR-01, NFR-06).
 * Die aktuelle Zeit kommt aus der Clock (AGENTS.md, Kapitel 3).
 */
export class StopwatchService {
  #timeEntryRepository;
  #projectRepository;
  #clock;

  /**
   * @param {{
   *   timeEntryRepository: { add: Function, stopOpen: Function, findOpen: Function },
   *   projectRepository: { findById: Function },
   *   clock: import('../domain/clock/Clock.js').Clock,
   * }} dependencies
   */
  constructor({ timeEntryRepository, projectRepository, clock }) {
    this.#timeEntryRepository = timeEntryRepository;
    this.#projectRepository = projectRepository;
    this.#clock = clock;
  }

  /**
   * Die laufende Zeit, damit die Oberfläche "Stoppen" nur dann anbietet (AK-15.3).
   * @param {number} userId angemeldeter Benutzer
   * @returns {Promise<{ entry: TimeEntry, projectName: string } | null>} null, wenn keine Zeit läuft
   */
  async running(userId) {
    const entry = await this.#timeEntryRepository.findOpen(userId);
    if (entry === null) return null;
    const project = await this.#loadProject(userId, entry.projectId);
    return { entry, projectName: project.name };
  }

  /**
   * Startet eine Zeit ab jetzt. Läuft schon eine Zeit von heute, endet sie in derselben Minute (FR-20).
   * @param {number} userId angemeldeter Benutzer
   * @param {{ projectId: number, description: string }} values
   * @returns {Promise<{ entry: TimeEntry, projectName: string, message: string, stoppedEntry: TimeEntry | null }>}
   *   entry ist die neue laufende Zeit, stoppedEntry die dabei gestoppte
   * @throws {import('../domain/errors/ValidationError.js').ValidationError} ohne gültige Beschreibung (FR-25)
   * @throws {NotFoundError} wenn das Projekt fehlt oder fremd ist
   * @throws {BusinessRuleError} bei FR-16, FR-21 oder A-24
   */
  async start(userId, { projectId, description }) {
    const project = await this.#loadProject(userId, projectId);
    const newEntry = TimeEntry.start(userId, project, description, this.#clock.now());
    const { entry, previousEntry } = await this.#timeEntryRepository.add(newEntry);

    const messages = [];
    if (previousEntry !== null) {
      messages.push(await this.#finishedMessage(userId, previousEntry));
    }
    messages.push(`${project.name} gestartet`);
    return { entry, projectName: project.name, message: messages.join(', '), stoppedEntry: stoppedEntryOf(previousEntry) };
  }

  /**
   * Stoppt die laufende Zeit. Unter einer Minute wird sie verworfen (FR-19).
   * @param {number} userId angemeldeter Benutzer
   * @returns {Promise<{ message: string, stoppedEntry: TimeEntry | null }>} stoppedEntry ist null, wenn die Zeit verworfen ist
   * @throws {BusinessRuleError} wenn keine Zeit läuft (AK-15.3)
   * @throws {import('../domain/errors/ValidationError.js').ValidationError} wenn sie über 24 Stunden läuft (FR-23)
   */
  async stop(userId) {
    const finished = await this.#timeEntryRepository.stopOpen(userId, this.#clock.now());
    if (finished === null) throw new BusinessRuleError(NOTHING_RUNNING_MESSAGE);
    return { message: await this.#finishedMessage(userId, finished), stoppedEntry: stoppedEntryOf(finished) };
  }

  async #finishedMessage(userId, { action, entry }) {
    const project = await this.#loadProject(userId, entry.projectId);
    return FINISHED_MESSAGES[action](project.name);
  }

  async #loadProject(userId, projectId) {
    const project = await this.#projectRepository.findById(userId, projectId);
    if (project === null) throw new NotFoundError(PROJECT_NOT_FOUND_MESSAGE);
    return project;
  }
}

/** Eine verworfene Zeit gibt es nicht mehr. Sie zählt darum nicht als gestoppt (FR-19). */
function stoppedEntryOf(finished) {
  if (finished === null || finished.action !== 'stopped') return null;
  return finished.entry;
}
