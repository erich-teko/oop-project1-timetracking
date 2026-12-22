import { Router } from 'express';
import { ValidationError } from '../../domain/errors/ValidationError.js';
import { calendarDateKey, formatLocalTime } from '../../domain/timeEntries/timeEntryCalendar.js';

const INVALID_DATE_MESSAGE = 'Bitte ein gültiges Datum angeben.';

/**
 * Endpunkte zum Ansehen der eigenen Zeiten (US-19, US-23).
 * app.js hängt den Router nur mit authenticate ein (US-04, NFR-06).
 *
 * | Methode | Adresse | Wirkung |
 * |---|---|---|
 * | GET | /day?date=JJJJ-MM-TT | Tagesliste, ohne date für heute |
 * | GET | /open-reminder | Offene Zeit von einem früheren Tag oder null |
 *
 * Datum und Uhrzeit gehen als lokale Werte in Europe/Zurich hinaus, zum Beispiel "2026-11-23" und "08:00".
 * So braucht das Frontend keine Zeitzone zu kennen (FR-26, NFR-12).
 * Dauer und Summe kommen in Minuten. Das Frontend zeigt sie als h:mm an (NFR-08).
 *
 * @param {{
 *   dayListService: import('../../services/DayListService.js').DayListService,
 *   openEntryReminderService: import('../../services/OpenEntryReminderService.js').OpenEntryReminderService,
 * }} dependencies
 */
export function createTimeEntryRouter({ dayListService, openEntryReminderService }) {
  const router = Router();

  router.get('/day', async (req, res) => {
    const dayList = await dayListService.dayList(req.userId, dateFrom(req));
    res.json(toDayListResponse(dayList));
  });

  router.get('/open-reminder', async (req, res) => {
    const entry = await openEntryReminderService.forgottenOpenEntry(req.userId);
    res.json({ reminder: toReminderResponse(entry) });
  });

  return router;
}

/**
 * @returns {string | undefined} der Wert von ?date= oder undefined, wenn er fehlt
 * @throws {ValidationError} wenn date mehrfach vorkommt (NFR-02)
 */
function dateFrom(req) {
  const { date } = req.query;
  if (date === undefined) {
    return undefined;
  }
  if (typeof date !== 'string') {
    throw new ValidationError(INVALID_DATE_MESSAGE, { field: 'date' });
  }
  return date;
}

/**
 * Tag mit Nachbartagen zum Blättern (AK-23.5), Tagessumme und Einträgen.
 * @param {Awaited<ReturnType<import('../../services/DayListService.js').DayListService['dayList']>>} dayList
 */
function toDayListResponse({ day, totalMinutes, rows }) {
  return {
    date: day.isoDate,
    previousDate: day.previous().isoDate,
    nextDate: day.next().isoDate,
    totalMinutes,
    entries: rows.map(toEntryResponse),
  };
}

/**
 * Eine Zeile der Tagesliste (AK-23.1). Bei einer laufenden Zeit sind endDate und endTime null (AK-23.4).
 * Ein Eintrag über Mitternacht steht an beiden Tagen, mit startDate und endDate (AK-23.3).
 * dayMinutes ist der Anteil des angezeigten Tages, durationMinutes die ganze Dauer.
 * projectClosed zeigt, dass sich der Eintrag weder ändern noch löschen lässt (FR-16, AK-17.3, AK-18.3).
 */
function toEntryResponse({ entry, dayMinutes, durationMinutes, projectName, customerName, projectClosed }) {
  const { start, end } = entry.range;
  let endDate = null;
  let endTime = null;
  if (end !== null) {
    endDate = calendarDateKey(end);
    endTime = formatLocalTime(end);
  }

  return {
    id: entry.id,
    projectId: entry.projectId,
    startDate: calendarDateKey(start),
    startTime: formatLocalTime(start),
    endDate,
    endTime,
    isRunning: entry.isOpen(),
    dayMinutes,
    durationMinutes,
    customerName,
    projectName,
    projectClosed,
    description: entry.description,
  };
}

/** Beginn der vergessenen Zeit für "Offene Zeit seit 22.11.2026 17:00" (AK-19.1). */
function toReminderResponse(entry) {
  if (entry === null) {
    return null;
  }
  const { start } = entry.range;
  return { id: entry.id, date: calendarDateKey(start), startTime: formatLocalTime(start) };
}
