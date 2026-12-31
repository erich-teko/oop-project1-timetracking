/**
 * Eingabehilfe und Formularwerte für Zeiten (NFR-02).
 *
 * Geprüft wird nur, ob die Pflichtfelder ausgefüllt und die Angaben zum Ende vollständig sind. Das spart einen unnötigen Aufruf der API.
 * Die Fachregeln, zum Beispiel Ende nach Beginn oder höchstens 24 Stunden, prüft nur das Backend (FR-23).
 */

/** Höchstlänge der Beschreibung für das Eingabefeld. Verbindlich prüft das Backend (FR-25). */
export const MAX_DESCRIPTION_LENGTH = 200;

/** Diese Meldungen gelten auch für die Stoppuhr (US-14). */
export const PROJECT_REQUIRED_MESSAGE = "Bitte ein Projekt auswählen.";
export const DESCRIPTION_REQUIRED_MESSAGE = "Bitte eine Beschreibung eingeben.";
const START_REQUIRED_MESSAGE = "Bitte Datum und Uhrzeit des Beginns angeben.";
const END_DATE_REQUIRED_MESSAGE = "Bitte auch das Datum des Endes angeben.";
const END_INCOMPLETE_MESSAGE = "Bitte Datum und Uhrzeit des Endes vollständig angeben oder die Uhrzeit ganz leeren.";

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
 * Werte zum Bearbeiten (US-17). Bei einer laufenden Zeit ist das Datum des Endes mit dem Tag der Liste vorbelegt,
 * damit zum Abschliessen nur noch die Uhrzeit fehlt.
 * @param {import("@/api/timeEntryApi.js").DayListEntry} entry Eintrag aus der Tagesliste
 * @param {string} isoDate Tag der Liste. Der Eintrag kann am Vortag begonnen haben (AK-23.3).
 * @returns {TimeEntryFormValues}
 */
export function valuesFromTimeEntry(entry, isoDate) {
  return {
    projectId: String(entry.projectId),
    description: entry.description,
    startDate: entry.startDate,
    startTime: entry.startTime,
    endDate: entry.endDate ?? isoDate,
    endTime: entry.endTime ?? "",
  };
}

/**
 * Aktueller Stand des bearbeiteten Eintrags. Er ändert sich, wenn die Stoppuhr die Zeit im offenen Formular stoppt.
 * @param {import("@/api/timeEntryApi.js").DayListEntry | undefined} entry Eintrag beim Öffnen des Formulars
 * @param {{ entries: import("@/api/timeEntryApi.js").DayListEntry[] } | undefined} dayList neu geladene Tagesliste
 * @returns {import("@/api/timeEntryApi.js").DayListEntry | undefined} entry, wenn die Liste ihn nicht enthält
 */
export function currentEntry(entry, dayList) {
  if (entry === undefined || dayList === undefined) {
    return entry;
  }
  const loaded = dayList.entries.find(({ id }) => id === entry.id);
  if (loaded === undefined) {
    return entry;
  }
  return loaded;
}

/**
 * Ende der bearbeiteten Zeit, sobald das Frontend vom Stoppen weiss.
 * Die Antwort der Stoppuhr geht vor. Sie gilt auch, wenn die Tagesliste nicht lädt
 * oder die Zeit nach Mitternacht nicht mehr enthält.
 * @param {import("@/api/timeEntryApi.js").DayListEntry | undefined} entry Stand aus der Tagesliste
 * @param {import("@/api/stopwatchApi.js").StoppedEntry | null} stoppedEntry seit dem Öffnen des Formulars gestoppte Zeit
 * @returns {{ endDate: string, endTime: string } | null} null, solange die Zeit läuft
 */
export function knownEnd(entry, stoppedEntry) {
  if (entry === undefined) {
    return null;
  }
  if (stoppedEntry !== null && stoppedEntry.id === entry.id) {
    return { endDate: stoppedEntry.endDate, endTime: stoppedEntry.endTime };
  }
  if (entry.isRunning) {
    return null;
  }
  return { endDate: entry.endDate, endTime: entry.endTime };
}

/**
 * Übernimmt das Ende der gestoppten Zeit ins Formular (A-26). Alle anderen Eingaben bleiben,
 * auch eine selbst eingegebene Uhrzeit des Endes.
 * @param {TimeEntryFormValues} values Eingaben im Formular
 * @param {{ endDate: string, endTime: string }} end
 * @returns {TimeEntryFormValues}
 */
export function valuesAfterStop(values, end) {
  if (values.endTime !== "") {
    return values;
  }
  return { ...values, ...end };
}

/**
 * Felder mit einer halb getippten Eingabe, zum Beispiel "07:--". Der Browser liefert dafür den Wert "".
 * Nur an badInput ist zu erkennen, dass das Feld nicht leer ist.
 * @param {Iterable<HTMLInputElement>} inputs Eingabefelder des Formulars
 * @returns {string[]} Namen der Felder
 */
export function incompleteFieldNames(inputs) {
  return Array.from(inputs).filter((input) => input.validity.badInput).map((input) => input.name);
}

/**
 * Meldet jedes leere Pflichtfeld und ein unvollständiges Ende.
 * Die Uhrzeit des Endes ist freiwillig: Ist sie ganz leer, ist die Zeit offen (A-21).
 * @param {TimeEntryFormValues} values
 * @param {string[]} [incompleteFields] Felder mit einer halb getippten Eingabe
 * @returns {Record<string, string>} Meldung pro Feld, leer wenn alles ausgefüllt ist
 */
export function validateTimeEntry(values, incompleteFields = []) {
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
  if (incompleteFields.includes("endDate") || incompleteFields.includes("endTime")) {
    errors.end = END_INCOMPLETE_MESSAGE;
  } else if (values.endDate === "" && values.endTime !== "") {
    errors.end = END_DATE_REQUIRED_MESSAGE;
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
 * Ist die Uhrzeit des Endes leer, geht die Zeit ohne Ende an die API (A-21).
 * @param {TimeEntryFormValues} values
 * @param {boolean} [expectsRunning] true: Das Formular hält die Zeit für laufend. Das Backend prüft das (A-26).
 * @returns {import("@/api/timeEntryApi.js").TimeEntryValues}
 */
export function timeEntryValuesForApi(values, expectsRunning = false) {
  let end = { endDate: values.endDate, endTime: values.endTime };
  if (values.endTime === "") {
    end = { endDate: null, endTime: null };
  }

  const valuesForApi = {
    projectId: Number(values.projectId),
    description: values.description,
    startDate: values.startDate,
    startTime: values.startTime,
    ...end,
  };
  if (expectsRunning) {
    valuesForApi.expectsRunning = true;
  }
  return valuesForApi;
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
