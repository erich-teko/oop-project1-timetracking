import { apiGet } from "./client.js";

const TIME_ENTRIES_PATH = "/time-entries";

/**
 * Eine Zeile der Tagesliste, wie sie die API liefert (AK-23.1).
 * Datum und Uhrzeit sind schon lokale Werte in Europe/Zurich. Das Frontend rechnet nicht mit Zeitzonen.
 * Bei einer laufenden Zeit sind endDate und endTime null (AK-23.4).
 *
 * @typedef {{
 *   id: number,
 *   projectId: number,
 *   startTime: string,
 *   endDate: string | null,
 *   endTime: string | null,
 *   isRunning: boolean,
 *   durationMinutes: number,
 *   customerName: string,
 *   projectName: string,
 *   description: string,
 * }} DayListEntry
 */

/**
 * Tagesliste mit den Nachbartagen zum Blättern (AK-23.5).
 * Alle Daten im Format JJJJ-MM-TT.
 *
 * @typedef {{
 *   date: string,
 *   previousDate: string,
 *   nextDate: string,
 *   totalMinutes: number,
 *   entries: DayListEntry[],
 * }} DayList
 */

/**
 * Offene Zeit von einem früheren Tag (US-19).
 * @typedef {{ id: number, date: string, startTime: string }} OpenReminder
 */

/**
 * Lädt die Tagesliste eines Tages (US-23).
 * @param {string} [date] Tag im Format JJJJ-MM-TT. Ohne Angabe liefert das Backend heute.
 * @returns {Promise<DayList>}
 * @throws {ApiError} mit field "date", wenn das Datum ungültig ist
 */
export async function getDayList(date) {
  if (date === undefined) {
    return apiGet(`${TIME_ENTRIES_PATH}/day`);
  }
  return apiGet(`${TIME_ENTRIES_PATH}/day?date=${encodeURIComponent(date)}`);
}

/**
 * Lädt den Hinweis auf eine offene Zeit von einem früheren Tag (US-19, FR-21).
 * @returns {Promise<OpenReminder | null>} null, wenn kein Hinweis nötig ist (AK-19.3)
 */
export async function getOpenReminder() {
  const { reminder } = await apiGet(`${TIME_ENTRIES_PATH}/open-reminder`);
  return reminder;
}
