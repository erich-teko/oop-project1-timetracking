import { Router } from 'express';
import { ValidationError } from '../../domain/errors/ValidationError.js';
import { calendarDateKey, formatLocalTime } from '../../domain/timeEntries/timeEntryCalendar.js';

const CREATED = 201;

/**
 * Endpunkte der Stoppuhr (US-14, US-15).
 * app.js hängt den Router nur mit authenticate ein (US-04, NFR-06).
 *
 * | Methode | Adresse | Wirkung |
 * |---|---|---|
 * | GET | /running | Laufende Zeit oder null (AK-15.3) |
 * | POST | /start | Zeit ab jetzt starten, Antwort 201 |
 * | POST | /stop | Laufende Zeit stoppen |
 *
 * Inhalt von /start: `{ projectId, description }`. Den Zeitpunkt bestimmt immer das Backend.
 * `message` ist der Text für den Benutzer, zum Beispiel "Website gestoppt, Hosting gestartet" (AK-14.2).
 *
 * @param {{ stopwatchService: import('../../services/StopwatchService.js').StopwatchService }} dependencies
 */
export function createStopwatchRouter({ stopwatchService }) {
  const router = Router();

  router.get('/running', async (req, res) => {
    res.json({ running: toRunningResponse(await stopwatchService.running(req.userId)) });
  });

  router.post('/start', async (req, res) => {
    const started = await stopwatchService.start(req.userId, startValuesFrom(req));
    res.status(CREATED).json({ running: toRunningResponse(started), message: started.message });
  });

  router.post('/stop', async (req, res) => {
    const { message } = await stopwatchService.stop(req.userId);
    res.json({ message });
  });

  return router;
}

/** Prüft die Form der Anfrage (NFR-02). Die Beschreibung prüft die Domäne (FR-25). */
function startValuesFrom(req) {
  const { body } = req;
  if (body === undefined || body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new ValidationError('Bitte gültige Angaben zur Zeit senden.');
  }
  const { projectId, description } = body;
  if (!Number.isSafeInteger(projectId) || projectId < 1) {
    throw new ValidationError('Bitte ein Projekt auswählen.', { field: 'projectId' });
  }
  return { projectId, description };
}

/** Beginn als lokale Werte in Europe/Zurich, wie in der Tagesliste (ADR-05). */
function toRunningResponse(running) {
  if (running === null) return null;
  const { entry, projectName } = running;
  const { start } = entry.range;
  return {
    id: entry.id,
    projectId: entry.projectId,
    projectName,
    description: entry.description,
    startDate: calendarDateKey(start),
    startTime: formatLocalTime(start),
  };
}
