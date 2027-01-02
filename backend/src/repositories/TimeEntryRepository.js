/**
 * Schnittstelle für das Speichern von Zeiteinträgen (US-14 bis US-25).
 * Services kennen nur diese Klasse, nicht Prisma (NFR-12). Abstrakt.
 *
 * Jede Methode erhält die ID des Benutzers oder einen Eintrag mit userId.
 * Einträge eines anderen Benutzers verhalten sich wie nicht vorhanden (FR-01, NFR-06).
 * Zeiten abgeschlossener Projekte lassen sich weder ändern noch löschen (FR-16).
 *
 * @typedef {{ action: 'stopped' | 'discarded', entry: TimeEntry }} FinishedEntry
 *   gestoppte oder verworfene laufende Zeit (FR-19)
 */
export class TimeEntryRepository {
  constructor() {
    if (new.target === TimeEntryRepository) {
      throw new TypeError('TimeEntryRepository ist abstrakt. Bitte eine Unterklasse verwenden.');
    }
  }

  /**
   * @param {number} userId angemeldeter Benutzer
   * @param {number} id gesuchter Eintrag
   * @returns {Promise<TimeEntry | null>} null, wenn der Eintrag fehlt oder einem anderen Benutzer gehört
   */
  async findById() {
    throw new Error(`${this.constructor.name} muss findById() umsetzen.`);
  }

  /**
   * Alle Einträge eines Benutzers, nach Beginn sortiert.
   * @param {number} userId angemeldeter Benutzer
   * @returns {Promise<TimeEntry[]>}
   */
  async list() {
    throw new Error(`${this.constructor.name} muss list() umsetzen.`);
  }

  /**
   * Einträge des Benutzers, die ab from und vor to beginnen, und dazu seine offene Zeit,
   * auch wenn sie vor from beginnt (US-23, US-24, A-18). Nach Beginn sortiert, jeder Eintrag nur einmal.
   * Alle Einträge stammen aus demselben Datenstand.
   * @param {number} userId angemeldeter Benutzer
   * @param {Date} from inklusive
   * @param {Date} to exklusive
   * @returns {Promise<TimeEntry[]>}
   */
  async listStartingBetweenOrOpen() {
    throw new Error(`${this.constructor.name} muss listStartingBetweenOrOpen() umsetzen.`);
  }

  /**
   * Die offene Zeit des Benutzers (US-19). Es gibt höchstens eine (FR-20).
   * @param {number} userId angemeldeter Benutzer
   * @returns {Promise<TimeEntry | null>}
   */
  async findOpen() {
    throw new Error(`${this.constructor.name} muss findOpen() umsetzen.`);
  }

  /**
   * @param {number} userId angemeldeter Benutzer
   * @param {number} projectId
   * @returns {Promise<boolean>} true, wenn auf diesem Projekt eine Zeit offen ist (FR-15)
   */
  async hasOpenEntry() {
    throw new Error(`${this.constructor.name} muss hasOpenEntry() umsetzen.`);
  }

  /**
   * Speichert einen neuen Eintrag. Eine offene Zeit beendet dabei die laufende (US-14, FR-20).
   * @param {TimeEntry} entry Eintrag ohne ID
   * @returns {Promise<{ entry: TimeEntry, previousEntry: FinishedEntry | null }>}
   * @throws {NotFoundError} wenn das Projekt fehlt oder einem anderen Benutzer gehört
   * @throws {BusinessRuleError} bei FR-16, FR-21 oder A-24
   */
  async add() {
    throw new Error(`${this.constructor.name} muss add() umsetzen.`);
  }

  /**
   * Stoppt die laufende Zeit des Benutzers. Unter einer Minute wird sie gelöscht (US-15, FR-19).
   * @param {number} userId angemeldeter Benutzer
   * @param {Date} now aktuelle Zeit
   * @returns {Promise<FinishedEntry | null>} null, wenn keine Zeit läuft
   */
  async stopOpen() {
    throw new Error(`${this.constructor.name} muss stopOpen() umsetzen.`);
  }

  /**
   * Speichert die Änderungen an einem bestehenden Eintrag.
   * @param {TimeEntry} entry Eintrag mit ID
   * @returns {Promise<TimeEntry>} der gespeicherte Eintrag
   * @throws {NotFoundError} wenn Eintrag oder Projekt fehlt oder einem anderen Benutzer gehört
   * @throws {BusinessRuleError} bei FR-16 oder FR-20
   */
  async update() {
    throw new Error(`${this.constructor.name} muss update() umsetzen.`);
  }

  /**
   * Speichert eine bearbeitete Zeit mit allen Korrekturen ganz oder gar nicht (FR-33, AK-21.3).
   * `plan` erhält den aktuellen Stand, auf dem auch gespeichert wird (AK-21.4).
   * @param {number} userId angemeldeter Benutzer
   * @param {(state: { entries: TimeEntry[], closedProjectIds: number[] }) => EntryChangeSet} plan
   * @returns {Promise<TimeEntry>} die gespeicherte bearbeitete Zeit, mit ID
   * @throws {NotFoundError} wenn ein Eintrag oder Projekt fehlt oder einem anderen Benutzer gehört
   * @throws {BusinessRuleError} bei FR-16
   */
  async applyChanges() {
    throw new Error(`${this.constructor.name} muss applyChanges() umsetzen.`);
  }

  /**
   * Löscht einen Eintrag (US-18).
   * @param {number} userId angemeldeter Benutzer
   * @param {number} id zu löschender Eintrag
   * @returns {Promise<boolean>} true, wenn ein Eintrag gelöscht wurde
   * @throws {BusinessRuleError} bei FR-16
   */
  async remove() {
    throw new Error(`${this.constructor.name} muss remove() umsetzen.`);
  }
}
