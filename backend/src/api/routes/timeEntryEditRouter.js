import { Router } from 'express';
import { NotFoundError } from '../../domain/errors/NotFoundError.js';
import { ValidationError } from '../../domain/errors/ValidationError.js';
import { instantFromLocal } from '../../domain/timeEntries/localDateTime.js';
import { calendarDateKey, formatLocalTime } from '../../domain/timeEntries/timeEntryCalendar.js';

const CREATED = 201;
const NO_CONTENT = 204;

/** Eine ID besteht nur aus Ziffern und beginnt nicht mit 0. */
const ID_PATTERN = /^[1-9]\d*$/;

/**
 * Endpunkte zum Erfassen, Bearbeiten und Löschen einer Zeit (US-16, US-17, US-18).
 * app.js hängt den Router nur mit authenticate ein (US-04, NFR-06).
 *
 * | Methode | Adresse | Wirkung |
 * |---|---|---|
 * | POST | / | Zeit erfassen, Antwort 201 |
 * | PUT | /:id | Zeit ändern, alle Felder des Formulars |
 * | DELETE | /:id | Zeit löschen, Antwort 204 |
 *
 * Inhalt von POST und PUT, Datum und Uhrzeit in Europe/Zurich (ADR-05):
 * `{ projectId, description, startDate, startTime, endDate, endTime, confirmedFingerprint? }`.
 * PUT kennt zusätzlich `expectsRunning: true`. Damit sagt das Formular, dass es die Zeit für laufend hält.
 * Ist sie inzwischen gestoppt, antwortet die API mit 409, statt sie wieder zu öffnen (A-26).
 *
 * Bei einer Überschneidung antwortet die API mit 409, und nichts ist gespeichert (FR-32).
 * `error.details` enthält die Korrekturen und ihren `fingerprint`. Zum Bestätigen sendet das Frontend
 * dieselbe Anfrage nochmals, mit diesem Wert als `confirmedFingerprint` (US-21).
 *
 * @param {{ timeEntryService: import('../../services/TimeEntryService.js').TimeEntryService }} dependencies
 */
export function createTimeEntryEditRouter({ timeEntryService }) {
  const router = Router();

  router.post('/', async (req, res) => {
    const { values, confirmedFingerprint } = inputFrom(req);
    const result = await timeEntryService.create(req.userId, values, confirmedFingerprint);
    res.status(CREATED).json(toSaveResponse(result));
  });

  router.put('/:id', async (req, res) => {
    const entryId = entryIdFrom(req);
    const { values, confirmedFingerprint } = inputFrom(req);
    const options = { expectsRunning: expectsRunningFrom(req) };
    res.json(toSaveResponse(await timeEntryService.update(req.userId, entryId, values, confirmedFingerprint, options)));
  });

  router.delete('/:id', async (req, res) => {
    await timeEntryService.delete(req.userId, entryIdFrom(req));
    res.status(NO_CONTENT).end();
  });

  return router;
}

/** Eine ungültige ID ergibt dasselbe wie ein fremder Eintrag (NFR-06). */
function entryIdFrom(req) {
  const entryId = Number(req.params.id);
  if (!ID_PATTERN.test(req.params.id) || !Number.isSafeInteger(entryId)) {
    throw new NotFoundError('Zeiteintrag nicht gefunden.');
  }
  return entryId;
}

/** Prüft die Form der Anfrage (NFR-02). Die Fachregeln prüfen Service und Domäne. */
function inputFrom(req) {
  const { body } = req;
  if (body === undefined || body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new ValidationError('Bitte gültige Angaben zur Zeit senden.');
  }

  const { projectId, description, confirmedFingerprint } = body;
  if (!Number.isSafeInteger(projectId) || projectId < 1) {
    throw new ValidationError('Bitte ein Projekt auswählen.', { field: 'projectId' });
  }
  if (confirmedFingerprint !== undefined && typeof confirmedFingerprint !== 'string') {
    throw new ValidationError('Die Bestätigung der Korrekturen ist ungültig.', { field: 'confirmedFingerprint' });
  }

  const start = instantFromLocal(body.startDate, body.startTime, 'start');
  return { values: { projectId, description, start, end: endFrom(body) }, confirmedFingerprint };
}

/** Ohne Angabe gilt false. Dann öffnet ein leeres Ende die Zeit bewusst wieder (A-21). */
function expectsRunningFrom({ body: { expectsRunning = false } }) {
  if (typeof expectsRunning !== 'boolean') {
    throw new ValidationError('Die Angabe zur laufenden Zeit ist ungültig.', { field: 'expectsRunning' });
  }
  return expectsRunning;
}

/** @returns {Date | null} null, wenn Datum und Uhrzeit des Endes fehlen. Dann läuft die Zeit weiter (A-21). */
function endFrom({ endDate = null, endTime = null }) {
  if (endDate === null && endTime === null) return null;
  return instantFromLocal(endDate, endTime, 'end');
}

/** @param {import('../../services/TimeEntryService.js').SaveResult} result */
function toSaveResponse({ entry, corrections }) {
  return { entry: toEntryResponse(entry), corrections };
}

/** Bei einer laufenden Zeit sind endDate und endTime null, wie in der Tagesliste. */
function toEntryResponse({ id, projectId, description, range: { start, end } }) {
  let endDate = null;
  let endTime = null;
  if (end !== null) {
    endDate = calendarDateKey(end);
    endTime = formatLocalTime(end);
  }

  return {
    id,
    projectId,
    description,
    startDate: calendarDateKey(start),
    startTime: formatLocalTime(start),
    endDate,
    endTime,
  };
}
