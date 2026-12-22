import { NotFoundError } from '../domain/errors/NotFoundError.js';
import { ValidationError } from '../domain/errors/ValidationError.js';
import { TimeEntry } from '../domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../domain/timeEntries/TimeRange.js';

const ENTRY_NOT_FOUND_MESSAGE = 'Zeiteintrag nicht gefunden.';
const PROJECT_NOT_FOUND_MESSAGE = 'Projekt nicht gefunden.';
const END_REQUIRED_MESSAGE = 'Bitte ein Ende angeben.';

/**
 * Anwendungsfälle zum Erfassen, Bearbeiten und Löschen einer Zeit (US-16, US-17, US-18).
 * Überschneidungen löst der TimeEntryCorrectionService auf (US-20, US-21).
 * Fremde Einträge und Projekte ergeben "nicht gefunden" (FR-01, NFR-06).
 *
 * @typedef {{ projectId: number, description: string, start: Date, end: Date | null }} TimeEntryValues
 * @typedef {{ entry: TimeEntry, corrections: string[] }} SaveResult gespeicherte Zeit und ausgeführte Korrekturen
 */
export class TimeEntryService {
  #timeEntryRepository;
  #projectRepository;
  #correctionService;

  /**
   * @param {{
   *   timeEntryRepository: { findById: Function, remove: Function },
   *   projectRepository: { findById: Function },
   *   correctionService: import('./TimeEntryCorrectionService.js').TimeEntryCorrectionService,
   * }} dependencies
   */
  constructor({ timeEntryRepository, projectRepository, correctionService }) {
    this.#timeEntryRepository = timeEntryRepository;
    this.#projectRepository = projectRepository;
    this.#correctionService = correctionService;
  }

  /**
   * Erfasst eine Zeit nachträglich (US-16). Sie braucht immer ein Ende.
   * @param {number} userId angemeldeter Benutzer
   * @param {TimeEntryValues} values
   * @param {string} [confirmedFingerprint] bestätigter Korrekturvorschlag (AK-21.1)
   * @returns {Promise<SaveResult>}
   */
  async create(userId, values, confirmedFingerprint) {
    if (values.end === null) throw new ValidationError(END_REQUIRED_MESSAGE, { field: 'end' });
    const entry = entryFrom(userId, null, values);
    (await this.#loadProject(userId, entry.projectId)).assertCanRecordTime();
    return this.#correctionService.save(userId, entry, confirmedFingerprint);
  }

  /**
   * Ändert eine Zeit (US-17). Nur eine laufende Zeit darf ohne Ende bleiben.
   * @param {number} userId angemeldeter Benutzer
   * @param {number} entryId
   * @param {TimeEntryValues} values alle Felder des Formulars
   * @param {string} [confirmedFingerprint] bestätigter Korrekturvorschlag (AK-17.4)
   * @returns {Promise<SaveResult>}
   */
  async update(userId, entryId, values, confirmedFingerprint) {
    const stored = await this.#timeEntryRepository.findById(userId, entryId);
    if (stored === null) throw new NotFoundError(ENTRY_NOT_FOUND_MESSAGE);
    (await this.#loadProject(userId, stored.projectId)).assertCanChangeTimeEntries();

    if (values.end === null && !stored.isOpen()) throw new ValidationError(END_REQUIRED_MESSAGE, { field: 'end' });
    const entry = entryFrom(userId, entryId, values);
    (await this.#loadProject(userId, entry.projectId)).assertCanRecordTime();
    return this.#correctionService.save(userId, entry, confirmedFingerprint);
  }

  /**
   * Löscht eine Zeit (US-18). Die Rückfrage ist Sache des Frontends (AK-18.2).
   * Das Repository lehnt Einträge abgeschlossener Projekte ab (FR-16).
   */
  async delete(userId, entryId) {
    const removed = await this.#timeEntryRepository.remove(userId, entryId);
    if (!removed) throw new NotFoundError(ENTRY_NOT_FOUND_MESSAGE);
  }

  async #loadProject(userId, projectId) {
    const project = await this.#projectRepository.findById(userId, projectId);
    if (project === null) throw new NotFoundError(PROJECT_NOT_FOUND_MESSAGE);
    return project;
  }
}

function entryFrom(userId, id, { projectId, description, start, end }) {
  return new TimeEntry({ id, userId, projectId, description, range: new TimeRange(start, end) });
}
