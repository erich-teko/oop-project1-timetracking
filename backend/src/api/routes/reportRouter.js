import { Router } from 'express';
import { ValidationError } from '../../domain/errors/ValidationError.js';
import { dateFrom } from '../dateQuery.js';
import { toLocalRange } from '../localRange.js';

/** Eine ID besteht nur aus Ziffern und beginnt nicht mit 0. */
const ID_PATTERN = /^[1-9]\d*$/;

/**
 * Endpunkte für die Auswertungen (US-24, US-25).
 * app.js hängt den Router nur mit authenticate ein (US-04, NFR-06).
 *
 * | Methode | Adresse | Wirkung |
 * |---|---|---|
 * | GET | /week?date=JJJJ-MM-TT | Auswertung der Woche mit diesem Tag, ohne date für die aktuelle Woche |
 * | GET | /project?projectId=1&from=JJJJ-MM-TT&to=JJJJ-MM-TT | Auswertung eines Projekts vom Von- bis und mit Bis-Datum |
 *
 * Daten gehen als lokale Werte in Europe/Zurich hinaus, zum Beispiel "2026-11-23" (ADR-05).
 * Summen kommen in Minuten. Das Frontend zeigt sie als h:mm an (NFR-08).
 *
 * @param {{
 *   weekReportService: import('../../services/WeekReportService.js').WeekReportService,
 *   projectReportService: import('../../services/ProjectReportService.js').ProjectReportService,
 * }} dependencies
 */
export function createReportRouter({ weekReportService, projectReportService }) {
  const router = Router();

  router.get('/week', async (req, res) => {
    const report = await weekReportService.weekReport(req.userId, dateFrom(req));
    res.json(toWeekReportResponse(report));
  });

  router.get('/project', async (req, res) => {
    const { from, to } = req.query;
    const report = await projectReportService.projectReport(req.userId, { projectId: projectIdFrom(req), from, to });
    res.json(toProjectReportResponse(report));
  });

  return router;
}

/**
 * Liest ?projectId= aus der Adresse. Ob es das Projekt gibt, prüft der Service.
 * Von- und Bis-Datum prüft die Domäne, auch wenn sie fehlen oder mehrfach vorkommen.
 * @returns {number}
 * @throws {ValidationError} wenn die ID fehlt oder keine gültige Zahl ist (NFR-02)
 */
function projectIdFrom(req) {
  const { projectId } = req.query;
  if (typeof projectId !== 'string' || !ID_PATTERN.test(projectId) || !Number.isSafeInteger(Number(projectId))) {
    throw new ValidationError('Bitte ein Projekt auswählen.', { field: 'projectId' });
  }
  return Number(projectId);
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

/**
 * Projekt mit Kunde, Auftragsbeschreibung und Budget (AK-25.2, AK-25.5), Zeitraum, Summe und Einträge (AK-25.1).
 * Die Werte unter project gelten für das ganze Projekt, totalMinutes nur für den Zeitraum.
 * @param {Awaited<ReturnType<import('../../services/ProjectReportService.js').ProjectReportService['projectReport']>>} report
 */
function toProjectReportResponse({ project, customerName, budget, period, totalMinutes, rows }) {
  return {
    project: {
      id: project.id,
      name: project.name,
      description: project.description,
      customerName,
      targetHours: project.targetHours,
      actualMinutes: budget.actualMinutes,
      budgetPercent: budget.budgetPercent,
      isOverBudget: budget.isOverBudget,
    },
    startDate: period.firstDay.isoDate,
    endDate: period.lastDay.isoDate,
    totalMinutes,
    entries: rows.map(toProjectReportEntry),
  };
}

/** Eine Zeile der Auswertung. periodMinutes ist der Anteil am Zeitraum (AK-25.4), durationMinutes die ganze Dauer. */
function toProjectReportEntry({ entry, periodMinutes, durationMinutes }) {
  return {
    id: entry.id,
    ...toLocalRange(entry.range),
    isRunning: entry.isOpen(),
    periodMinutes,
    durationMinutes,
    description: entry.description,
  };
}
