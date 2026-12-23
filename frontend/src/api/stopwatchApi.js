import { apiGet, apiPost } from "./client.js";

const TIME_ENTRIES_PATH = "/time-entries";

/**
 * Die laufende Zeit, wie sie die API liefert. Datum und Uhrzeit sind lokale Werte (ADR-05).
 *
 * @typedef {{
 *   id: number,
 *   projectId: number,
 *   projectName: string,
 *   description: string,
 *   startDate: string,
 *   startTime: string,
 * }} RunningEntry
 */

/**
 * Ende einer gerade gestoppten Zeit, als lokale Werte (ADR-05).
 * @typedef {{ id: number, endDate: string, endTime: string }} StoppedEntry
 */

/**
 * Lädt die laufende Zeit (AK-15.3).
 * @returns {Promise<RunningEntry | null>} null, wenn keine Zeit läuft
 */
export async function getRunningEntry() {
  const { running } = await apiGet(`${TIME_ENTRIES_PATH}/running`);
  return running;
}

/**
 * Startet eine Zeit ab jetzt (US-14). Den Zeitpunkt bestimmt das Backend.
 * Läuft schon eine Zeit von heute, beendet das Backend sie (AK-14.2, AK-14.5).
 * @param {{ projectId: number, description: string }} values
 * @returns {Promise<{ running: RunningEntry, message: string, stoppedEntry: StoppedEntry | null }>}
 *   message zeigt das Frontend unverändert an. stoppedEntry ist null, wenn keine Zeit gestoppt ist.
 * @throws {ApiError} mit field "description", wenn die Beschreibung fehlt (AK-14.4)
 */
export async function startTimeEntry(values) {
  return apiPost(`${TIME_ENTRIES_PATH}/start`, values);
}

/**
 * Stoppt die laufende Zeit (US-15).
 * @returns {Promise<{ message: string, stoppedEntry: StoppedEntry | null }>}
 *   message zeigt das Frontend unverändert an. stoppedEntry ist null, wenn die Zeit verworfen ist (FR-19).
 * @throws {ApiError} mit Status 409, wenn keine Zeit läuft
 */
export async function stopTimeEntry() {
  return apiPost(`${TIME_ENTRIES_PATH}/stop`);
}
