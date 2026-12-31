import { CorrectionProposal } from '../domain/overlaps/CorrectionProposal.js';
import { CorrectionConfirmationRequiredError } from '../domain/errors/CorrectionConfirmationRequiredError.js';
import { NotFoundError } from '../domain/errors/NotFoundError.js';

/** Fingerabdruck, solange der Benutzer noch keinen Vorschlag bestätigt hat. */
const NOTHING_CONFIRMED = '';

/**
 * Speichert eine bearbeitete Zeit und löst Überschneidungen auf (US-20, US-21).
 *
 * Schnittstelle für den TimeEntryService (#63, Zeit erfassen und bearbeiten):
 * 1. `save(userId, entry)` speichert direkt, wenn es keine Überschneidung gibt (AK-20.5).
 * 2. Sonst wirft es CorrectionConfirmationRequiredError mit dem Vorschlag. Nichts ist gespeichert (FR-32).
 * 3. Nach "Übernehmen" ruft er `save(userId, entry, proposal.fingerprint())` erneut auf.
 *    Alles wird zusammen gespeichert (FR-33). Hat sich die Zeit oder ein anderer Eintrag geändert,
 *    kommt wieder der Fehler, mit dem neuen Vorschlag (AK-21.4).
 *
 * Er erhält nur das Zeiteintrag-Repository und die Clock (Interface Segregation, Dependency Inversion).
 */
export class TimeEntryCorrectionService {
  #timeEntryRepository;
  #clock;

  /**
   * @param {{
   *   timeEntryRepository: { applyChanges: Function },
   *   clock: import('../domain/clock/Clock.js').Clock,
   * }} dependencies
   */
  constructor({ timeEntryRepository, clock }) {
    this.#timeEntryRepository = timeEntryRepository;
    this.#clock = clock;
  }

  /**
   * @param {number} userId angemeldeter Benutzer
   * @param {import('../domain/timeEntries/TimeEntry.js').TimeEntry} edited die bearbeitete Zeit, neu oder bestehend
   * @param {string} [confirmedFingerprint] Fingerabdruck des Vorschlags, den der Benutzer bestätigt hat
   * @param {{ expectsRunning?: boolean }} [options] true: Der Benutzer sah die Zeit als laufend (A-26)
   * @returns {Promise<{ entry: import('../domain/timeEntries/TimeEntry.js').TimeEntry, corrections: string[] }>}
   *   die gespeicherte Zeit und die ausgeführten Korrekturen in Worten
   * @throws {import('../domain/errors/ValidationError.js').ValidationError} bei A-20
   * @throws {CorrectionConfirmationRequiredError} wenn der Benutzer (neu) bestätigen muss
   * @throws {import('../domain/errors/BusinessRuleError.js').BusinessRuleError} bei FR-16, FR-20, FR-22, FR-34 oder A-26
   */
  async save(userId, edited, confirmedFingerprint = NOTHING_CONFIRMED, { expectsRunning = false } = {}) {
    if (edited.userId !== userId) throw new NotFoundError('Zeiteintrag nicht gefunden.');
    let corrections = [];
    const entry = await this.#timeEntryRepository.applyChanges(userId, ({ entries, closedProjectIds }) => {
      if (expectsRunning) assertNotStoppedMeanwhile(edited, entries);
      const now = this.#clock.now();
      edited.assertOpenEntryHasStarted(now);
      const proposal = CorrectionProposal.create({ edited, others: entries, now, closedProjectIds });
      assertConfirmed(proposal, confirmedFingerprint);
      corrections = proposal.descriptions();
      return proposal.toChangeSet();
    });
    return { entry, corrections };
  }
}

/** A-26: Nur eine Speicherung ohne Ende kann eine gestoppte Zeit wieder öffnen. */
function assertNotStoppedMeanwhile(edited, entries) {
  if (!edited.isOpen()) return;
  const stored = entries.find((entry) => entry.id === edited.id);
  if (stored !== undefined) stored.assertStillRunning();
}

/** FR-32: Korrigiert wird nur, was der Benutzer genau so bestätigt hat. */
function assertConfirmed(proposal, confirmedFingerprint) {
  if (proposal.isEmpty() || proposal.matches(confirmedFingerprint)) return;
  const changed = confirmedFingerprint !== NOTHING_CONFIRMED;
  throw new CorrectionConfirmationRequiredError(proposal, { changed });
}
