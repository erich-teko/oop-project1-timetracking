/**
 * Was die Knöpfe in der Rückfrage vor dem Löschen tun (US-09), ohne DOM und darum direkt testbar.
 *
 * - "Löschen" schliesst den Dialog und meldet den Kunden an onConfirm (AK-09.1).
 * - "Abbrechen", Escape und ein Klick neben den Dialog melden nur "geschlossen".
 *   Der Kunde bleibt erhalten, onConfirm wird nicht aufgerufen (AK-09.3).
 *
 * Den Wechsel auf "geschlossen" meldet Base UI über onOpenChange. Darum geht er hier über changeOpen().
 *
 * Die Tests prüfen nur diese Funktionen: Wer changeOpen(false) aufruft, löscht nichts.
 * Dass Base UI bei "Abbrechen", Escape und einem Klick daneben wirklich changeOpen(false) aufruft,
 * prüfen sie nicht, weil die Tests ohne DOM laufen. Das ist im Browser durchgeklickt.
 *
 * @param {{
 *   customer: object,
 *   onConfirm: (customer: object) => void,
 *   setOpen: (open: boolean) => void,
 * }} dialog
 * @returns {{ confirm: () => void, changeOpen: (open: boolean) => void }}
 */
export function deleteDialogActions({ customer, onConfirm, setOpen }) {
  function confirm() {
    setOpen(false);
    onConfirm(customer);
  }

  function changeOpen(open) {
    setOpen(open);
  }

  return { confirm, changeOpen };
}
