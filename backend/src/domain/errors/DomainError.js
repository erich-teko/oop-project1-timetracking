/**
 * Basisklasse aller fachlichen Fehler.
 * Die Meldung richtet sich an den Benutzer und ist darum auf Deutsch.
 * Die API übersetzt die Unterklassen in HTTP-Status.
 */
export class DomainError extends Error {
  /**
   * @param {string} message Meldung für den Benutzer
   * @param {{ cause?: unknown }} [options] ursprünglicher Fehler, falls vorhanden
   */
  constructor(message, options) {
    super(message, options);
    this.name = new.target.name;
  }

  /**
   * Zusätzliche Angaben für den Aufrufer, zum Beispiel ein Korrekturvorschlag.
   * Eine Unterklasse überschreibt den Getter. Die API gibt die Werte unverändert weiter.
   * @returns {object | undefined}
   */
  get details() {
    return undefined;
  }
}
