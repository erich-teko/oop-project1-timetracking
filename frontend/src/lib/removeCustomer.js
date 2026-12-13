import { GENERAL_ERROR, formErrorsFrom } from "./formErrors.js";

/**
 * Ablauf nach der Bestätigung "Löschen" (US-09), ohne DOM und darum direkt testbar.
 *
 * Ob der Kunde gelöscht werden darf, entscheidet das Backend (FR-10).
 * Hat er Projekte, kommt dessen Meldung unverändert zurück (AK-09.2).
 * Andere Fehler ergeben eine neutrale Meldung ohne technische Details (NFR-03).
 *
 * Danach lädt der Ablauf die Liste neu, auch nach einem Fehler, und meldet sich erst dann zurück.
 * Die Seite gibt die Knöpfe erst danach wieder frei. Sonst stünde der gelöschte Kunde
 * bis zum Neuladen noch da und liesse sich ein zweites Mal löschen.
 *
 * Der Ablauf wirft nie. Scheitert das Neuladen, kommt eine Meldung zurück.
 * So gibt die Seite die Knöpfe in jedem Fall wieder frei.
 * Die Meldung des Löschens hat Vorrang, weil sie für den Benutzer wichtiger ist.
 *
 * @param {{
 *   customer: { id: number },
 *   remove: (id: number) => Promise<void>,
 *   reload: () => Promise<unknown>,
 * }} request
 * @returns {Promise<{ error: string | null }>} error ist null, wenn der Kunde gelöscht ist
 */
export async function removeCustomer({ customer, remove, reload }) {
  let error = null;
  try {
    await remove(customer.id);
  } catch (caught) {
    error = formErrorsFrom(caught, [])[GENERAL_ERROR];
  }

  try {
    await reload();
  } catch (caught) {
    if (error === null) {
      error = formErrorsFrom(caught, [])[GENERAL_ERROR];
    }
  }

  return { error };
}
