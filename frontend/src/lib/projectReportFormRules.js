/**
 * Eingabehilfe und Formularwerte für die Projektauswertung (US-25, NFR-02).
 *
 * Die Prüfung spart einen unnötigen Aufruf der API. Verbindlich prüft das Backend.
 */

const PROJECT_REQUIRED_MESSAGE = "Bitte ein Projekt auswählen.";
const PERIOD_REQUIRED_MESSAGE = "Bitte einen Zeitraum auswählen.";

/**
 * Werte des Formulars. Alle sind Texte, ohne Auswahl leer. Die Daten haben das Format JJJJ-MM-TT.
 * @typedef {{ projectId: string, from: string, to: string }} ProjectReportFormValues
 */

/** Felder des Formulars, bei denen eine Meldung der API erscheinen kann. */
export const PROJECT_REPORT_FIELD_NAMES = Object.freeze(["projectId", "from", "to"]);

/**
 * Zu Beginn ist nichts ausgewählt (A-25).
 * @returns {ProjectReportFormValues}
 */
export function emptyProjectReportValues() {
  return { projectId: "", from: "", to: "" };
}

/**
 * Meldet ein fehlendes Projekt und einen fehlenden Zeitraum.
 * Der Kalender liefert Von- und Bis-Datum immer zusammen und in der richtigen Reihenfolge (A-25).
 * AK-25.3 prüft darum nur das Backend.
 *
 * @param {ProjectReportFormValues} values
 * @returns {Record<string, string>} Meldung pro Feld, leer wenn alles stimmt
 */
export function validateProjectReport({ projectId, from }) {
  const errors = {};
  if (projectId === "") {
    errors.projectId = PROJECT_REQUIRED_MESSAGE;
  }
  if (from === "") {
    errors.from = PERIOD_REQUIRED_MESSAGE;
  }
  return errors;
}

/**
 * Meldung beim Zeitraum. Das Formular hat dafür ein Feld, die API meldet "from" oder "to" (NFR-03).
 * @param {Record<string, string>} errors
 * @returns {string | undefined}
 */
export function periodErrorFrom(errors) {
  return errors.from ?? errors.to;
}

/**
 * Meldungen nach einer Eingabe. Die Meldungen zu den geänderten Feldern fallen weg.
 * @param {Record<string, string>} errors
 * @param {string[]} fieldNames zum Beispiel ["from", "to"]
 * @returns {Record<string, string>}
 */
export function withoutErrorsOf(errors, fieldNames) {
  return Object.fromEntries(Object.entries(errors).filter(([name]) => !fieldNames.includes(name)));
}

/**
 * Auswahl der Projekte mit dem Kunden dahinter, zum Beispiel "Website (Muster AG)".
 * Auch abgeschlossene Projekte sind wählbar. Sie sind gekennzeichnet (A-25).
 *
 * @param {Array<{ id: number, name: string, customerId: number, status: string }>} projects
 * @param {Array<{ id: number, displayName: string }>} customers
 * @returns {Array<{ value: number, label: string }>}
 */
export function reportProjectOptions(projects, customers) {
  const namesById = new Map(customers.map((customer) => [customer.id, customer.displayName]));
  return projects.map((project) => {
    let label = `${project.name} (${namesById.get(project.customerId)})`;
    if (project.status === "CLOSED") {
      label = `${label}, abgeschlossen`;
    }
    return { value: project.id, label };
  });
}
