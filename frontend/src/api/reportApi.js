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
