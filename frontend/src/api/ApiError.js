/**
 * Fehler einer API-Anfrage.
 *
 * Trägt neben der Meldung den HTTP-Status und das betroffene Feld.
 * So kann ein Formular den Fehler beim richtigen Feld zeigen (NFR-03).
 * Manche Fehler haben Zusatzangaben in details, zum Beispiel einen Korrekturvorschlag (US-20, ADR-04).
 */
export class ApiError extends Error {
  #status;
  #field;
  #details;
  #isUnreachable;

  /**
   * @param {string} message verständliche deutsche Meldung
   * @param {{ status?: number, field?: string, details?: object, isUnreachable?: boolean }} [options]
   *   status: HTTP-Status, fehlt bei Netzwerkfehlern
   *   field: Eingabefeld aus der Fehlerantwort, fehlt bei allgemeinen Fehlern
   *   details: Zusatzangaben aus der Fehlerantwort, fehlen bei den meisten Fehlern
   *   isUnreachable: true, wenn die Anfrage das Backend nicht erreicht hat
   */
  constructor(message, { status, field, details, isUnreachable = false } = {}) {
    super(message);
    this.name = "ApiError";
    this.#status = status;
    this.#field = field;
    this.#details = details;
    this.#isUnreachable = isUnreachable;
  }

  get status() {
    return this.#status;
  }

  get field() {
    return this.#field;
  }

  get details() {
    return this.#details;
  }

  get isUnreachable() {
    return this.#isUnreachable;
  }
}