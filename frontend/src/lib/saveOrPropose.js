import { ApiError } from "@/api/ApiError.js";

/**
 * Korrekturvorschlag des Backends (US-20).
 * @typedef {{
 *   message: string,
 *   corrections: Array<{ entryId: number, description: string }>,
 *   fingerprint: string,
 * }} CorrectionProposal message erklärt, warum eine Bestätigung nötig ist
 */

/**
 * Speichert eine Zeit oder liefert den Korrekturvorschlag, den der Benutzer zuerst bestätigen muss (FR-32).
 *
 * Eine Überschneidung ist für das Formular kein Fehler, sondern eine Rückfrage.
 * Andere Fehler gibt die Funktion weiter, zum Beispiel wenn ein Eintrag eines
 * abgeschlossenen Projekts betroffen ist. Dann erscheint kein Vorschlag (AK-22.2).
 *
 * @template T
 * @param {() => Promise<T>} save sendet die Zeit an die API
 * @returns {Promise<{ saved: T | null, proposal: CorrectionProposal | null }>} genau eines von beiden ist gesetzt
 */
export async function saveOrPropose(save) {
  try {
    return { saved: await save(), proposal: null };
  } catch (error) {
    if (!isCorrectionRequest(error)) {
      throw error;
    }
    const { corrections, fingerprint } = error.details;
    return { saved: null, proposal: { message: error.message, corrections, fingerprint } };
  }
}

function isCorrectionRequest(error) {
  return error instanceof ApiError
    && typeof error.details?.fingerprint === "string"
    && Array.isArray(error.details.corrections);
}
