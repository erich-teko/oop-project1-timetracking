/**
 * Eingabehilfe und Formularwerte für Zeiten (NFR-02).
 *
 * Geprüft wird nur, ob die Pflichtfelder ausgefüllt sind. Das spart einen unnötigen Aufruf der API.
 * Die Fachregeln, zum Beispiel Ende nach Beginn oder höchstens 24 Stunden, prüft nur das Backend (FR-23).
 */

/** Höchstlänge der Beschreibung für das Eingabefeld. Verbindlich prüft das Backend (FR-25). */
export const MAX_DESCRIPTION_LENGTH = 200;

const PROJECT_REQUIRED_MESSAGE = "Bitte ein Projekt auswählen.";
const DESCRIPTION_REQUIRED_MESSAGE = "Bitte eine Beschreibung eingeben.";
const START_REQUIRED_MESSAGE = "Bitte Datum und Uhrzeit des Beginns angeben.";
const END_REQUIRED_MESSAGE = "Bitte Datum und Uhrzeit des Endes angeben.";

/**
 * Werte des Formulars. Alle sind Texte, wie die Eingabefelder sie liefern.
 * @typedef {{
 *   projectId: string,
 *   description: string,
 *   startDate: string,
 *   startTime: string,
 *   endDate: string,
 *   endTime: string,
 * }} TimeEntryFormValues
 */

/** Felder des Formulars. "start" und "end" nennt das Backend, wenn der ganze Zeitpunkt nicht passt. */
export const TIME_ENTRY_FIELD_NAMES = Object.freeze([
  "projectId", "description", "start", "startDate", "startTime", "end", "endDate", "endTime",
]);

/**
 * Werte zum Erfassen (US-16). Beginn und Ende sind mit dem angezeigten Tag vorbelegt.
 * @param {string} isoDate angezeigter Tag im Format JJJJ-MM-TT
 * @returns {TimeEntryFormValues}
 */
export function emptyTimeEntryValues(isoDate) {
  return { projectId: "", description: "", startDate: isoDate, startTime: "", endDate: isoDate, endTime: "" };
}

/**
 * Werte zum Bearbeiten (US-17). Bei einer laufenden Zeit bleibt das Ende leer.
 * @param {import("@/api/timeEntryApi.js").DayListEntry} entry Eintrag aus der Tagesliste
 * @param {string} isoDate Tag der Liste. Ein Eintrag gehört zum Tag seines Beginns (FR-24).
 * @returns {TimeEntryFormValues}
 */
export function valuesFromTimeEntry(entry, isoDate) {
  return {
    projectId: String(entry.projectId),
    description: entry.description,
    startDate: isoDate,
    startTime: entry.startTime,
    endDate: entry.endDate ?? "",
    endTime: entry.endTime ?? "",
  };
}

/**
 * Meldet jedes leere Pflichtfeld.
 * @param {TimeEntryFormValues} values
 * @param {{ endIsOptional: boolean }} options endIsOptional: Eine laufende Zeit darf ohne Ende bleiben.
 * @returns {Record<string, string>} Meldung pro Feld, leer wenn alles ausgefüllt ist
 */
export function validateTimeEntry(values, { endIsOptional }) {
  const errors = {};
  if (values.projectId === "") {
    errors.projectId = PROJECT_REQUIRED_MESSAGE;
  }
  if (values.description.trim() === "") {
    errors.description = DESCRIPTION_REQUIRED_MESSAGE;
  }
  if (values.startDate === "" || values.startTime === "") {
    errors.start = START_REQUIRED_MESSAGE;
  }

  const staysOpen = endIsOptional && values.endDate === "" && values.endTime === "";
  if (!staysOpen && (values.endDate === "" || values.endTime === "")) {
    errors.end = END_REQUIRED_MESSAGE;
  }
  return errors;
}

/**
 * Meldung zu Beginn oder Ende. Datum und Uhrzeit teilen sich einen Platz für die Meldung.
 * @param {Record<string, string>} errors
 * @param {"start" | "end"} name
 * @returns {string | undefined}
 */
export function dateTimeError(errors, name) {
  return errors[name] ?? errors[`${name}Date`] ?? errors[`${name}Time`];
}

/**
 * Meldungen nach einer Eingabe. Die Meldung zum geänderten Feld fällt weg.
 * Bei Datum und Uhrzeit fällt auch die gemeinsame Meldung zu Beginn oder Ende weg.
 * @param {Record<string, string>} errors
 * @param {string} fieldName zum Beispiel "startTime"
 * @returns {Record<string, string>}
 */
export function withoutErrorsOf(errors, fieldName) {
  const boundary = fieldName.replace(/(Date|Time)$/, "");
  const cleared = [fieldName];
  if (boundary !== fieldName) {
    cleared.push(boundary, `${boundary}Date`, `${boundary}Time`);
  }
  return Object.fromEntries(Object.entries(errors).filter(([name]) => !cleared.includes(name)));
}

/**
 * Wandelt die Texte des Formulars in die Werte der API um (ADR-05).
 * @param {TimeEntryFormValues} values
 * @returns {import("@/api/timeEntryApi.js").TimeEntryValues}
 */
export function timeEntryValuesForApi(values) {
  return {
    projectId: Number(values.projectId),
    description: values.description,
    startDate: values.startDate,
    startTime: values.startTime,
    endDate: values.endDate || null,
    endTime: values.endTime || null,
  };
}

/**
 * Auswahl der Projekte: nur aktive (FR-16), mit dem Kunden dahinter, zum Beispiel "Website (Muster AG)".
 * @param {Array<{ id: number, name: string, customerId: number, status: string }>} projects
 * @param {Array<{ id: number, displayName: string }>} customers
 * @returns {Array<{ value: number, label: string }>}
 */
export function projectOptions(projects, customers) {
  const namesById = new Map(customers.map((customer) => [customer.id, customer.displayName]));
  return projects
    .filter((project) => project.status === "ACTIVE")
    .map((project) => ({ value: project.id, label: `${project.name} (${namesById.get(project.customerId)})` }));
}
