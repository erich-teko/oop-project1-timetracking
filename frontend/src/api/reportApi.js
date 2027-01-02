import { apiGet } from "./client.js";

const REPORTS_PATH = "/reports";

/**
 * Wochenauswertung, wie sie die API liefert (US-24).
 * Alle Daten im Format JJJJ-MM-TT, alle Summen in Minuten.
 * days enthält immer sieben Tage von Montag bis Sonntag (AK-24.1).
 * previousDate und nextDate sind die Montage der Nachbarwochen zum Blättern (A-23).
 *
 * @typedef {{
 *   startDate: string,
 *   endDate: string,
 *   previousDate: string,
 *   nextDate: string,
 *   totalMinutes: number,
 *   days: Array<{ date: string, totalMinutes: number }>,
 *   projects: Array<{ projectId: number, projectName: string, customerName: string, totalMinutes: number }>,
 * }} WeekReport
 */

/**
 * Lädt die Auswertung einer Woche (US-24).
 * @param {string} [date] beliebiger Tag der Woche im Format JJJJ-MM-TT. Ohne Angabe gilt die aktuelle Woche.
 * @returns {Promise<WeekReport>}
 * @throws {ApiError} mit field "date", wenn das Datum ungültig ist
 */
export async function getWeekReport(date) {
  if (date === undefined) {
    return apiGet(`${REPORTS_PATH}/week`);
  }
  return apiGet(`${REPORTS_PATH}/week?date=${encodeURIComponent(date)}`);
}

/**
 * Eintrag der Projektauswertung. Beginn und Ende sind lokale Werte in Europe/Zurich (ADR-05).
 * Bei einer laufenden Zeit sind endDate und endTime null.
 * periodMinutes ist der Anteil am Zeitraum (AK-25.4), durationMinutes die ganze Dauer.
 *
 * @typedef {{
 *   id: number,
 *   startDate: string,
 *   startTime: string,
 *   endDate: string | null,
 *   endTime: string | null,
 *   isRunning: boolean,
 *   periodMinutes: number,
 *   durationMinutes: number,
 *   description: string,
 * }} ProjectReportEntry
 */

/**
 * Projektauswertung für einen Zeitraum, wie sie die API liefert (US-25).
 * Die Werte unter project gelten für das ganze Projekt (AK-25.2), totalMinutes nur für den Zeitraum (AK-25.1).
 *
 * @typedef {{
 *   project: {
 *     id: number,
 *     name: string,
 *     description: string,
 *     customerName: string,
 *     targetHours: number,
 *     actualMinutes: number,
 *     budgetPercent: number,
 *     isOverBudget: boolean,
 *   },
 *   startDate: string,
 *   endDate: string,
 *   totalMinutes: number,
 *   entries: ProjectReportEntry[],
 * }} ProjectReport
 */

/**
 * Lädt die Auswertung eines Projekts vom Von-Datum bis und mit Bis-Datum (US-25).
 * @param {{ projectId: string, from: string, to: string }} selection Von- und Bis-Datum im Format JJJJ-MM-TT
 * @returns {Promise<ProjectReport>}
 * @throws {ApiError} mit field "projectId", "from" oder "to", wenn eine Angabe ungültig ist (AK-25.3)
 */
export async function getProjectReport({ projectId, from, to }) {
  const query = new URLSearchParams({ projectId, from, to });
  return apiGet(`${REPORTS_PATH}/project?${query}`);
}
