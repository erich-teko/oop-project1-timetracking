import { GENERAL_ERROR, formErrorsFrom } from "./formErrors.js";

/**
 * Ablauf nach der Bestätigung "Löschen" (US-09), ohne DOM und darum direkt testbar.
 *
 * Ob der Kunde gelöscht werden darf, entscheidet das Backend (FR-10).
 * Hat er Projekte, kommt dessen Meldung unverändert zurück (AK-09.2).
 * Andere Fehler ergeben eine neutrale Meldung ohne technische Details (NFR-03).
 *
 * @param {{ customer: { id: number }, remove: (id: number) => Promise<void> }} request
 * @returns {Promise<{ error: string | null }>} error ist null, wenn der Kunde gelöscht ist
 */
export async function removeCustomer({ customer, remove }) {
  try {
    await remove(customer.id);
    return { error: null };
  } catch (error) {
    return { error: formErrorsFrom(error, [])[GENERAL_ERROR] };
  }
}
