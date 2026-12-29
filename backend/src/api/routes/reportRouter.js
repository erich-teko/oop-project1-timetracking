import { Router } from 'express';
import { dateFrom } from '../dateQuery.js';

/**
 * Endpunkte für die Auswertungen (US-24).
 * app.js hängt den Router nur mit authenticate ein (US-04, NFR-06).
 *
 * | Methode | Adresse | Wirkung |
 * |---|---|---|
 * | GET | /week?date=JJJJ-MM-TT | Auswertung der Woche mit diesem Tag, ohne date für die aktuelle Woche |
 *
 * Daten gehen als lokale Werte in Europe/Zurich hinaus, zum Beispiel "2026-11-23" (ADR-05).
 * Summen kommen in Minuten. Das Frontend zeigt sie als h:mm an (NFR-08).
 *
 * @param {{ weekReportService: import('../../services/WeekReportService.js').WeekReportService }} dependencies
 */
export function createReportRouter({ weekReportService }) {
  const router = Router();

  router.get('/week', async (req, res) => {
    const report = await weekReportService.weekReport(req.userId, dateFrom(req));
    res.json(toWeekReportResponse(report));
  });

  return router;
}

/**
 * Woche mit den Montagen der Nachbarwochen zum Blättern (A-23), Summen pro Tag (AK-24.1) und Projekt (AK-24.2).
 * @param {Awaited<ReturnType<import('../../services/WeekReportService.js').WeekReportService['weekReport']>>} report
 */
function toWeekReportResponse({ week, totalMinutes, days, projects }) {
  return {
    startDate: week.monday.isoDate,
    endDate: week.sunday.isoDate,
    previousDate: week.previous().monday.isoDate,
    nextDate: week.next().monday.isoDate,
    totalMinutes,
    days: days.map(({ day, minutes }) => ({ date: day.isoDate, totalMinutes: minutes })),
    projects: projects.map(({ projectId, projectName, customerName, minutes }) => ({
      projectId, projectName, customerName, totalMinutes: minutes,
    })),
  };
}
