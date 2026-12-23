import { DESCRIPTION_REQUIRED_MESSAGE, PROJECT_REQUIRED_MESSAGE } from "./timeEntryFormRules.js";

/**
 * Eingabehilfe und Formularwerte der Stoppuhr (US-14, NFR-02).
 * Geprüft wird nur, ob die Pflichtfelder ausgefüllt sind. Verbindlich prüft das Backend (FR-25).
 */

/** Felder, bei denen eine Meldung der API erscheinen kann (NFR-03). */
export const STOPWATCH_FIELD_NAMES = Object.freeze(["projectId", "description"]);

/**
 * Werte des Formulars. Beide sind Texte, wie die Eingabefelder sie liefern.
 * @typedef {{ projectId: string, description: string }} StopwatchFormValues
 */

/** @returns {StopwatchFormValues} */
export function emptyStopwatchValues() {
  return { projectId: "", description: "" };
}

/**
 * Das gewählte Projekt, solange es noch zur Auswahl steht.
 * Ist es inzwischen abgeschlossen, ist die Auswahl wieder leer (AK-12.3).
 * @param {string} projectId
 * @param {Array<{ value: number, label: string }>} options wählbare Projekte
 * @returns {string} "" wenn das Projekt nicht mehr wählbar ist
 */
export function selectableProjectId(projectId, options) {
  if (options.some(({ value }) => String(value) === projectId)) {
    return projectId;
  }
  return "";
}

/**
 * Meldet jedes leere Pflichtfeld (AK-14.4).
 * @param {StopwatchFormValues} values
 * @returns {Record<string, string>} Meldung pro Feld, leer wenn alles ausgefüllt ist
 */
export function validateStopwatch(values) {
  const errors = {};
  if (values.projectId === "") {
    errors.projectId = PROJECT_REQUIRED_MESSAGE;
  }
  if (values.description.trim() === "") {
    errors.description = DESCRIPTION_REQUIRED_MESSAGE;
  }
  return errors;
}

/**
 * Wandelt die Texte des Formulars in die Werte der API um.
 * @param {StopwatchFormValues} values
 * @returns {{ projectId: number, description: string }}
 */
export function stopwatchValuesForApi(values) {
  return { projectId: Number(values.projectId), description: values.description };
}
