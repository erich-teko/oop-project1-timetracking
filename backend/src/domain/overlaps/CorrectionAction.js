import { CorrectionText } from './CorrectionText.js';
import { rangeFingerprint } from './rangeFingerprint.js';

/**
 * Eine Korrektur an einem anderen Eintrag, die eine Überschneidung mit der bearbeiteten Zeit auflöst.
 * Entwurfsmuster Command: Die Korrektur beschreibt sich selbst (describe) und
 * trägt ihre Änderungen in einen Änderungssatz ein (applyTo). Gespeichert wird erst nach
 * der Bestätigung durch den Benutzer (FR-32), alles zusammen (FR-33).
 *
 * Abstrakte Basisklasse. Jede Unterklasse steht für einen Fall A bis D aus L2, Kapitel 5.4,
 * und sagt mit `static matches(other, edited)`, ob sie zur Lage des anderen Eintrags passt.
 */
export class CorrectionAction {
  #entry;
  #edited;

  /**
   * @param {import('../timeEntries/TimeEntry.js').TimeEntry} entry der betroffene andere Eintrag, unverändert
   * @param {import('./Span.js').Span} edited die bearbeitete Zeit. Sie bleibt unverändert (FR-31).
   */
  constructor(entry, edited) {
    if (new.target === CorrectionAction) {
      throw new TypeError('CorrectionAction ist abstrakt. Bitte eine Unterklasse verwenden.');
    }
    this.#entry = entry;
    this.#edited = edited;
  }

  get entry() { return this.#entry; }
  get edited() { return this.#edited; }

  /** @returns {string} kurzer Name der Art, zum Beispiel "trimEnd" */
  get kind() {
    throw new Error(`${this.constructor.name} muss kind umsetzen.`);
  }

  /** @returns {string} die Korrektur in Worten, zum Beispiel "09:15–09:45 wird gelöscht" */
  describe() {
    throw new Error(`${this.constructor.name} muss describe() umsetzen.`);
  }

  /** @param {import('./EntryChangeSet.js').EntryChangeSet} changeSet */
  applyTo() {
    throw new Error(`${this.constructor.name} muss applyTo() umsetzen.`);
  }

  /**
   * Hält fest, welcher Eintrag in welchem Zustand wie korrigiert wird.
   * Ändert sich der Eintrag bis zur Bestätigung, ändert sich auch der Fingerabdruck (AK-21.4).
   * @returns {string}
   */
  fingerprint() {
    return `${this.kind}:${this.#entry.id}:${rangeFingerprint(this.#entry.range)}`;
  }

  /**
   * @param {Array<Date | null>} newTimes die Zeiten nach der Korrektur, die der Text nennt
   * @returns {CorrectionText}
   */
  textFor(newTimes) {
    const { start, end } = this.#entry.range;
    return new CorrectionText(this.#edited.start, [start, end, ...newTimes]);
  }
}
