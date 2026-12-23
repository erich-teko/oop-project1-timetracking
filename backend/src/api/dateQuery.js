import { ValidationError } from '../domain/errors/ValidationError.js';

const INVALID_DATE_MESSAGE = 'Bitte ein gültiges Datum angeben.';

/**
 * Liest ?date= aus der Adresse. Ob es den Tag gibt, prüft CalendarDay.
 * @param {import('express').Request} req
 * @returns {string | undefined} der Wert von ?date= oder undefined, wenn er fehlt
 * @throws {ValidationError} wenn date mehrfach vorkommt (NFR-02)
 */
export function dateFrom(req) {
  const { date } = req.query;
  if (date === undefined) {
    return undefined;
  }
  if (typeof date !== 'string') {
    throw new ValidationError(INVALID_DATE_MESSAGE, { field: 'date' });
  }
  return date;
}
