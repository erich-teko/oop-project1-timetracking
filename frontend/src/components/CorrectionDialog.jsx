import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { correctionDialogActions } from "@/lib/correctionDialogActions";

/**
 * Rückfrage bei einer Überschneidung (US-20, US-21).
 *
 * Zeigt alle Korrekturen. Der Benutzer übernimmt sie gemeinsam oder bricht ab (FR-32).
 * Die Texte kommen fertig vom Backend, zum Beispiel "08:00–09:30 wird auf 08:00–09:00 gekürzt" (AK-20.1).
 * Was die Knöpfe tun, steht in correctionDialogActions() und ist dort getestet.
 *
 * @param {{
 *   proposal: import("@/lib/saveOrPropose").CorrectionProposal,
 *   open: boolean,
 *   isSubmitting: boolean,
 *   onConfirm: (fingerprint: string) => void,
 *   onCancel: () => void,
 *   returnFocusTo: import("react").RefObject<HTMLElement | null>,
 * }} props returnFocusTo erhält nach dem Schliessen den Tastaturfokus. Der Dialog hat keinen eigenen Knopf zum Öffnen.
 */
function CorrectionDialog({ proposal, open, isSubmitting, onConfirm, onCancel, returnFocusTo }) {
  const actions = correctionDialogActions({ proposal, isSubmitting, onConfirm, onCancel });

  let confirmLabel = "Übernehmen";
  if (isSubmitting) {
    confirmLabel = "Wird gespeichert ...";
  }

  return (
    <AlertDialog open={open} onOpenChange={actions.changeOpen}>
      <AlertDialogContent finalFocus={returnFocusTo}>
        <AlertDialogHeader>
          <AlertDialogTitle>Überschneidung mit anderen Zeiten</AlertDialogTitle>
          <AlertDialogDescription>{proposal.message}</AlertDialogDescription>
        </AlertDialogHeader>
        <CorrectionList corrections={proposal.corrections} />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSubmitting}>Abbrechen</AlertDialogCancel>
          <AlertDialogAction disabled={isSubmitting} onClick={actions.confirm}>
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Eine Zeile pro Korrektur, in der Reihenfolge des Backends (AK-20.6). */
export function CorrectionList({ corrections }) {
  return (
    <ul className="grid list-disc gap-1 pl-5 text-sm">
      {corrections.map((correction) => (
        <li key={correction.entryId}>{correction.description}</li>
      ))}
    </ul>
  );
}

export default CorrectionDialog;
