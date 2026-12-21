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

  /**
   * Die anderen Einträge, wie sie nach dem Speichern aussehen.
   * @param {import('../timeEntries/TimeEntry.js').TimeEntry[]} others die anderen Einträge vor der Korrektur
   * @returns {import('../timeEntries/TimeEntry.js').TimeEntry[]}
   */
  othersAfter(others) {
    const changedIds = new Set([...this.#updated, ...this.#removed].map((entry) => entry.id));
    const unchanged = others.filter((entry) => !changedIds.has(entry.id));
    return [...unchanged, ...this.#updated, ...this.#added];
  }

  get edited() { return this.#edited; }
  get updated() { return [...this.#updated]; }
  get removed() { return [...this.#removed]; }
  get added() { return [...this.#added]; }
}
