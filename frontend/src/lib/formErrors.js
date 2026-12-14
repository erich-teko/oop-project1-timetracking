import { ApiError } from "@/api/ApiError.js";

/** Schlüssel für Meldungen, die zu keinem Feld gehören. */
export const GENERAL_ERROR = "general";

const UNEXPECTED_ERROR_MESSAGE =
  "Ein unerwarteter Fehler ist aufgetreten. Bitte später erneut versuchen.";

/**
 * Ordnet einen Fehler der API einem Formularfeld zu (NFR-03).
 *
 * Nennt die Fehlerantwort ein Feld des Formulars, steht die Meldung bei diesem Feld.
 * Sonst erscheint sie als allgemeine Meldung über dem Formular.
 * Fehler ohne API-Bezug zeigen eine neutrale Meldung, damit keine technischen Details
 * in der Oberfläche erscheinen.
 *
 * @param {unknown} error der gefangene Fehler
 * @param {string[]} fieldNames die Felder des Formulars, zum Beispiel ["username", "password"]
 * @returns {Record<string, string>} genau eine Meldung, beim Feld oder unter GENERAL_ERROR
 */
export function formErrorsFrom(error, fieldNames) {
  if (!(error instanceof ApiError)) {
    return { [GENERAL_ERROR]: UNEXPECTED_ERROR_MESSAGE };
  }

  if (fieldNames.includes(error.field)) {
    return { [error.field]: error.message };
  }

  return { [GENERAL_ERROR]: error.message };
}

/**
 * @param {Record<string, string>} errors Ergebnis einer Prüfung, Meldung pro Feld
 * @returns {boolean} true, wenn das Ergebnis keine Meldung enthält
 */
export function hasNoErrors(errors) {
  return Object.keys(errors).length === 0;
}
