import { ValidationError } from '../errors/ValidationError.js';

/**
 * Höchstlänge jedes Textfelds eines Kunden, gezählt ohne Leerzeichen am Rand (A-15).
 * Derselbe Wert steht als Eingabehilfe in frontend/src/lib/customerFormRules.js.
 * Ändert er sich, müssen beide Stellen gleich nachgeführt werden.
 */
export const MAX_TEXT_LENGTH = 100;

const TOO_LONG_MESSAGE = `Bitte höchstens ${MAX_TEXT_LENGTH} Zeichen eingeben.`;

/**
 * Prüft ein Pflichtfeld aus Text, zum Beispiel Firmenname oder Ort (FR-07, FR-08, FR-09).
 * Leerzeichen am Rand zählen nicht. "   " gilt also als leer.
 *
 * @param {unknown} value Eingabe
 * @param {{ field: string, message: string }} rule betroffenes Feld und Meldung, wenn es leer ist
 * @returns {string} der Text ohne Leerzeichen am Rand
 * @throws {ValidationError} wenn der Wert fehlt, kein Text ist, nur aus Leerzeichen besteht oder zu lang ist (A-15)
 */
export function requiredText(value, { field, message }) {
  if (typeof value !== 'string') {
    throw new ValidationError(message, { field });
  }

  const trimmed = value.trim();
  if (trimmed === '') {
    throw new ValidationError(message, { field });
  }

  return withinMaxLength(trimmed, field);
}

/**
 * Prüft ein freiwilliges Feld aus Text, zum Beispiel Kontaktperson oder UID-Nummer (FR-07).
 * Fehlt der Wert, ergibt das einen leeren Text.
 *
 * @param {unknown} value Eingabe
 * @param {{ field: string, message: string }} rule betroffenes Feld und Meldung, wenn der Wert kein Text ist
 * @returns {string} der Text ohne Leerzeichen am Rand, sonst ""
 * @throws {ValidationError} wenn der Wert weder fehlt noch Text ist, zum Beispiel eine Zahl, oder zu lang ist (A-15)
 */
export function optionalText(value, { field, message }) {
  if (value === undefined || value === null) {
    return '';
  }

  if (typeof value !== 'string') {
    throw new ValidationError(message, { field });
  }

  return withinMaxLength(value.trim(), field);
}

/**
 * A-15: Ein Textfeld hat höchstens MAX_TEXT_LENGTH Zeichen, gezählt nach dem Entfernen der Leerzeichen am Rand.
 * Gezählt wird mit String.length, also in UTF-16-Einheiten wie bei maxLength im Browser.
 * Anders als hier zählt maxLength die Leerzeichen am Rand mit. Das Formular nimmt darum nie mehr an als das Backend.
 */
function withinMaxLength(trimmed, field) {
  if (trimmed.length > MAX_TEXT_LENGTH) {
    throw new ValidationError(TOO_LONG_MESSAGE, { field });
  }
  return trimmed;
}
