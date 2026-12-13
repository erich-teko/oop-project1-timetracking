/**
 * Fehler einer API-Anfrage.
 *
 * Trägt neben der Meldung den HTTP-Status und das betroffene Feld.
 * So kann ein Formular den Fehler beim richtigen Feld zeigen (NFR-03).
 */
export class ApiError extends Error {
  #status;
  #field;

  /**
   * @param {string} message verständliche deutsche Meldung
   * @param {{ status?: number, field?: string }} [options]
   *   status: HTTP-Status, fehlt bei Netzwerkfehlern
   *   field: Eingabefeld aus der Fehlerantwort, fehlt bei allgemeinen Fehlern
   */
  constructor(message, { status, field } = {}) {
    super(message);
    this.name = "ApiError";
    this.#status = status;
    this.#field = field;
  }

  get status() {
    return this.#status;
  }

  get field() {
    return this.#field;
  }
}