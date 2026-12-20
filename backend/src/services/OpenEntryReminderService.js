/**
 * Anwendungsfall Hinweis auf eine vergessene laufende Zeit (US-19).
 *
 * Er liest nur, er ändert nichts. Er sieht nur die Einträge des angemeldeten Benutzers (FR-01, NFR-06).
 * Die aktuelle Zeit kommt aus der Clock (AGENTS.md, Kapitel 3).
 */
export class OpenEntryReminderService {
  #timeEntryRepository;
  #clock;

  /**
   * @param {{
   *   timeEntryRepository: { findOpen: Function },
   *   clock: import('../domain/clock/Clock.js').Clock,
   * }} dependencies
   */
  constructor({ timeEntryRepository, clock }) {
    this.#timeEntryRepository = timeEntryRepository;
    this.#clock = clock;
  }

  /**
   * Offene Zeit, die seit einem früheren Tag läuft (US-19, FR-21).
   * Läuft keine Zeit oder läuft sie erst seit heute, gibt es keinen Hinweis (AK-19.3).
   *
   * @param {number} userId angemeldeter Benutzer
   * @returns {Promise<import('../domain/timeEntries/TimeEntry.js').TimeEntry | null>}
   */
  async forgottenOpenEntry(userId) {
    const open = await this.#timeEntryRepository.findOpen(userId);
    if (open === null) {
      return null;
    }
    if (!open.isOpenSinceEarlierDay(this.#clock.now())) {
      return null;
    }
    return open;
  }
}
