import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { deleteDialogActions } from "@/lib/deleteDialogActions";

/**
 * Knopf "Löschen" mit Rückfrage (US-09).
 *
 * Erst "Löschen" im Dialog meldet den Kunden an onConfirm (AK-09.1).
 * "Abbrechen" schliesst den Dialog, der Kunde bleibt erhalten (AK-09.3).
 * Ob der Kunde Projekte hat (AK-09.2), entscheidet das Backend. Die Meldung zeigt die Seite.
 * Was die Knöpfe tun, steht in deleteDialogActions() und ist dort getestet.
 *
 * @param {{
 *   customer: { id: number, displayName: string },
 *   onConfirm: (customer: object) => void,
 *   disabled?: boolean,
 * }} props
 */
function DeleteCustomerDialog({ customer, onConfirm, disabled = false }) {
  const [open, setOpen] = useState(false);
  const actions = deleteDialogActions({ item: customer, onConfirm, setOpen });

  return (
    <AlertDialog open={open} onOpenChange={actions.changeOpen}>
      <AlertDialogTrigger
        disabled={disabled}
        aria-label={`${customer.displayName} löschen`}
        render={<Button variant="destructive" size="sm" />}
      >
        <Trash2 aria-hidden="true" data-icon="inline-start" />
        Löschen
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Kunde "{customer.displayName}" löschen?</AlertDialogTitle>
          <AlertDialogDescription>Der Kunde wird endgültig entfernt.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Abbrechen</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={actions.confirm}>
            Löschen
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default DeleteCustomerDialog;
