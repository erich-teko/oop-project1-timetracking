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
 * reload() ist mutate() von SWR und wirft nicht. Scheitert das Neuladen, legt SWR den Fehler
 * in useCustomers() ab, und die Seite zeigt ihn anstelle der Liste. Darum braucht es hier kein catch.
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

  await reload();

  return { error };
}
