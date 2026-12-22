/**
 * Was die Knöpfe in der Rückfrage vor dem Löschen tun (US-09, US-18), ohne DOM und darum direkt testbar.
 *
 * - "Löschen" schliesst den Dialog und meldet den Kunden oder die Zeit an onConfirm (AK-09.1, AK-18.1).
 * - "Abbrechen", Escape und ein Klick neben den Dialog melden nur "geschlossen".
 *   Nichts wird gelöscht, onConfirm wird nicht aufgerufen (AK-09.3, AK-18.2).
 *
 * Den Wechsel auf "geschlossen" meldet Base UI über onOpenChange. Darum geht er hier über changeOpen().
 *
 * Die Tests prüfen nur diese Funktionen: Wer changeOpen(false) aufruft, löscht nichts.
 * Dass Base UI bei "Abbrechen", Escape und einem Klick daneben wirklich changeOpen(false) aufruft,
 * prüfen sie nicht, weil die Tests ohne DOM laufen. Das ist im Browser durchgeklickt.
 *
 * @param {{
 *   item: object,
 *   onConfirm: (item: object) => void,
 *   setOpen: (open: boolean) => void,
 * }} dialog
 * @returns {{ confirm: () => void, changeOpen: (open: boolean) => void }}
 */
export function deleteDialogActions({ item, onConfirm, setOpen }) {
  function confirm() {
    setOpen(false);
    onConfirm(item);
  }

  function changeOpen(open) {
    setOpen(open);
  }

  return { confirm, changeOpen };
}
