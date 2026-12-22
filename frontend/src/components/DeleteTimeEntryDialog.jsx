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
 * Knopf "Löschen" mit Rückfrage (US-18).
 *
 * Erst "Löschen" im Dialog meldet die Zeit an onConfirm (AK-18.1).
 * "Abbrechen" schliesst den Dialog, die Zeit bleibt erhalten (AK-18.2).
 * Was die Knöpfe tun, steht in deleteDialogActions() und ist dort getestet.
 *
 * @param {{
 *   entry: import("@/api/timeEntryApi").DayListEntry,
 *   onConfirm: (entry: import("@/api/timeEntryApi").DayListEntry) => void,
 *   disabled?: boolean,
 * }} props
 */
function DeleteTimeEntryDialog({ entry, onConfirm, disabled = false }) {
  const [open, setOpen] = useState(false);
  const actions = deleteDialogActions({ item: entry, onConfirm, setOpen });

  return (
    <AlertDialog open={open} onOpenChange={actions.changeOpen}>
      <AlertDialogTrigger
        disabled={disabled}
        aria-label={`${entry.projectName} ab ${entry.startTime} löschen`}
        render={<Button variant="destructive" size="sm" />}
      >
        <Trash2 aria-hidden="true" data-icon="inline-start" />
        Löschen
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Zeit ab {entry.startTime} auf "{entry.projectName}" löschen?
          </AlertDialogTitle>
          <AlertDialogDescription>Die Zeit wird endgültig entfernt.</AlertDialogDescription>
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

export default DeleteTimeEntryDialog;
