const MAX_NAME_LENGTH = 80;
const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_TARGET_HOURS = 9999;

const CUSTOMER_REQUIRED_MESSAGE = "Bitte einen Kunden auswählen.";
const NAME_MESSAGE = "Name: 1 bis 80 Zeichen";
const DESCRIPTION_MESSAGE = "Auftragsbeschreibung: höchstens 2000 Zeichen";
const TARGET_HOURS_MESSAGE = "Zielstunden: ganze Zahl von 1 bis 9999";

/**
 * Leere Werte für das Formular zum Erfassen eines Projekts (US-10).
 * @returns {{ customerId: string, name: string, description: string, targetHours: string }}
 */
export function emptyProjectValues() {
  return { customerId: "", name: "", description: "", targetHours: "" };
}

/**
 * Formularwerte eines bestehenden Projekts (US-11).
 * @param {object} project Projekt aus der API
 * @returns {{ customerId: string, name: string, description: string, targetHours: string }}
 */
export function valuesFromProject(project) {
  return {
    customerId: String(project.customerId),
    name: project.name,
    description: project.description,
    targetHours: String(project.targetHours),
  };
}

/**
 * Prüft Eingaben vor dem API-Aufruf. Die verbindliche Prüfung bleibt im Backend.
 * @param {{ customerId: string, name: string, description: string, targetHours: string }} values
 * @param {boolean} isEditing ob ein bestehendes Projekt bearbeitet wird
 * @returns {Record<string, string>}
 */
export function validateProject(values, isEditing = false) {
  const errors = {};

  if (!isEditing && !isValidId(values.customerId)) {
    errors.customerId = CUSTOMER_REQUIRED_MESSAGE;
  }

  const name = typeof values.name === "string" ? values.name.trim() : "";
  if (name.length < 1 || name.length > MAX_NAME_LENGTH) {
    errors.name = NAME_MESSAGE;
  }

  if (typeof values.description !== "string" || values.description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = DESCRIPTION_MESSAGE;
  }

  const targetHours = Number(values.targetHours);
  if (!Number.isInteger(targetHours) || targetHours < 1 || targetHours > MAX_TARGET_HOURS) {
    errors.targetHours = TARGET_HOURS_MESSAGE;
  }

  return errors;
}

function isValidId(value) {
  return /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) >= 1;
}
