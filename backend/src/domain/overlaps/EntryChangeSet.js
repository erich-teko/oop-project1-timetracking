/**
 * Alle Änderungen, die ein bestätigter Korrekturvorschlag auslöst:
 * die bearbeitete Zeit selbst und die Korrekturen an den anderen Einträgen.
 * Das Repository speichert sie in einer einzigen Transaktion: ganz oder gar nicht (FR-33).
 */
export class EntryChangeSet {
  #edited;
  #updated = [];
  #removed = [];
  #added = [];

  /**
   * @param {import('../timeEntries/TimeEntry.js').TimeEntry} edited die bearbeitete Zeit:
   *   ohne ID wird sie neu angelegt, mit ID geändert
   */
  constructor(edited) {
    this.#edited = edited;
  }

  /** @param {import('../timeEntries/TimeEntry.js').TimeEntry} entry ein bestehender Eintrag mit ID */
  update(entry) { this.#updated.push(entry); }

  /** @param {import('../timeEntries/TimeEntry.js').TimeEntry} entry ein bestehender Eintrag mit ID */
  remove(entry) { this.#removed.push(entry); }

  /** @param {import('../timeEntries/TimeEntry.js').TimeEntry} entry ein neuer Eintrag ohne ID */
  add(entry) { this.#added.push(entry); }

  get edited() { return this.#edited; }
  get updated() { return [...this.#updated]; }
  get removed() { return [...this.#removed]; }
  get added() { return [...this.#added]; }
}
