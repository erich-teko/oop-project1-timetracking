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
import { formatEntryStart, isPartOfEntry } from "@/lib/timeFormat";

const DELETE_MESSAGE = "Die Zeit wird endgültig entfernt.";
const DELETE_WHOLE_MESSAGE = "Die ganze Zeit wird endgültig entfernt, auch der Teil an den anderen Tagen.";

/**
 * Knopf "Löschen" mit Rückfrage (US-18).
 *
 * Erst "Löschen" im Dialog meldet die Zeit an onConfirm (AK-18.1).
 * "Abbrechen" schliesst den Dialog, die Zeit bleibt erhalten (AK-18.2).
 * Bei einer Zeit über Mitternacht sagt der Dialog, dass er den ganzen Eintrag löscht (AK-23.3).
 * Was die Knöpfe tun, steht in deleteDialogActions() und ist dort getestet.
 *
 * @param {{
 *   entry: import("@/api/timeEntryApi").DayListEntry,
 *   listDate: string,
 *   onConfirm: (entry: import("@/api/timeEntryApi").DayListEntry) => void,
 *   disabled?: boolean,
 * }} props listDate ist der angezeigte Tag im Format JJJJ-MM-TT
 */
function DeleteTimeEntryDialog({ entry, listDate, onConfirm, disabled = false }) {
  const [open, setOpen] = useState(false);
  const actions = deleteDialogActions({ item: entry, onConfirm, setOpen });
  const start = formatEntryStart(entry, listDate);

  let message = DELETE_MESSAGE;
  if (isPartOfEntry(entry)) {
    message = DELETE_WHOLE_MESSAGE;
  }

  return (
    <AlertDialog open={open} onOpenChange={actions.changeOpen}>
      <AlertDialogTrigger
        disabled={disabled}
        aria-label={`${entry.projectName} ab ${start} löschen`}
        render={<Button variant="destructive" size="sm" />}
      >
        <Trash2 aria-hidden="true" data-icon="inline-start" />
        Löschen
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Zeit ab {start} auf "{entry.projectName}" löschen?
          </AlertDialogTitle>
          <AlertDialogDescription>{message}</AlertDialogDescription>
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
