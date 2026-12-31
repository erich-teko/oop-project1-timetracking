import { apiDelete, apiGet, apiPost, apiPut } from "./client.js";

const TIME_ENTRIES_PATH = "/time-entries";

/**
 * Eine Zeile der Tagesliste, wie sie die API liefert (AK-23.1).
 * Datum und Uhrzeit sind schon lokale Werte in Europe/Zurich. Das Frontend rechnet nicht mit Zeitzonen.
 * Bei einer laufenden Zeit sind endDate und endTime null (AK-23.4).
 * Ein Eintrag über Mitternacht steht an beiden Tagen in der Liste (AK-23.3).
 * dayMinutes ist der Anteil des angezeigten Tages, durationMinutes die ganze Dauer.
 * Mit projectClosed lässt sich der Eintrag weder ändern noch löschen (AK-17.3, AK-18.3).
 *
 * @typedef {{
 *   id: number,
 *   projectId: number,
 *   startDate: string,
 *   startTime: string,
 *   endDate: string | null,
 *   endTime: string | null,
 *   isRunning: boolean,
 *   dayMinutes: number,
 *   durationMinutes: number,
 *   customerName: string,
 *   projectName: string,
 *   projectClosed: boolean,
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

/**
 * Angaben zum Speichern einer Zeit (US-16, US-17). Datum und Uhrzeit sind lokale Werte (ADR-05).
 * Bleibt eine laufende Zeit offen, sind endDate und endTime null.
 * Mit expectsRunning lehnt das Backend ab, wenn die Zeit inzwischen gestoppt ist (A-26).
 *
 * @typedef {{
 *   projectId: number,
 *   description: string,
 *   startDate: string,
 *   startTime: string,
 *   endDate: string | null,
 *   endTime: string | null,
 *   expectsRunning?: boolean,
 * }} TimeEntryValues
 */

/**
 * Gespeicherte Zeit und die dabei ausgeführten Korrekturen in Worten.
 * @typedef {{ entry: TimeEntryValues & { id: number }, corrections: string[] }} SavedTimeEntry
 */

/**
 * Erfasst eine Zeit nachträglich (US-16).
 * @param {TimeEntryValues} values
 * @param {string} [confirmedFingerprint] bestätigter Korrekturvorschlag (AK-21.1)
 * @returns {Promise<SavedTimeEntry>}
 * @throws {ApiError} mit dem Korrekturvorschlag in details, wenn sich die Zeit überschneidet (US-20)
 */
export async function createTimeEntry(values, confirmedFingerprint) {
  return apiPost(TIME_ENTRIES_PATH, { ...values, confirmedFingerprint });
}

/**
 * Ändert eine Zeit (US-17).
 * @param {number} id
 * @param {TimeEntryValues} values alle Felder des Formulars
 * @param {string} [confirmedFingerprint] bestätigter Korrekturvorschlag (AK-17.4)
 * @returns {Promise<SavedTimeEntry>}
 * @throws {ApiError} mit dem Korrekturvorschlag in details, wenn sich die Zeit überschneidet (US-20)
 */
export async function updateTimeEntry(id, values, confirmedFingerprint) {
  return apiPut(`${TIME_ENTRIES_PATH}/${id}`, { ...values, confirmedFingerprint });
}

/**
 * Löscht eine Zeit (US-18).
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function deleteTimeEntry(id) {
  await apiDelete(`${TIME_ENTRIES_PATH}/${id}`);
}
