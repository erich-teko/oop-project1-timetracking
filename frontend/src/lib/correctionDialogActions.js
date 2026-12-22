/**
 * Was die Knöpfe im Korrekturdialog tun (US-21), ohne DOM und darum direkt testbar.
 *
 * - "Übernehmen" bestätigt genau den angezeigten Vorschlag über seinen Fingerabdruck (AK-21.1).
 *   Der Dialog bleibt offen, bis die Antwort da ist. Ist der Vorschlag veraltet, zeigt er den neuen (AK-21.4).
 * - "Abbrechen" und Escape schliessen den Dialog. Nichts wird gespeichert (AK-21.2).
 * - Während des Speicherns lässt sich nichts mehr abbrechen, weil die Anfrage schon unterwegs ist.
 *
 * @param {{
 *   proposal: import("./saveOrPropose.js").CorrectionProposal,
 *   isSubmitting: boolean,
 *   onConfirm: (fingerprint: string) => void,
 *   onCancel: () => void,
 * }} dialog
 * @returns {{ confirm: () => void, changeOpen: (open: boolean) => void }}
 */
export function correctionDialogActions({ proposal, isSubmitting, onConfirm, onCancel }) {
  function confirm() {
    onConfirm(proposal.fingerprint);
  }

  function changeOpen(open) {
    if (open || isSubmitting) {
      return;
    }
    onCancel();
  }

  return { confirm, changeOpen };
}
