import { useState } from "react";
import { Check } from "lucide-react";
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
import { closeProjectDialogActions } from "@/lib/closeProjectDialogActions";

/**
 * Knopf zum Abschliessen mit Rückfrage (US-12).
 *
 * @param {{
 *   project: object,
 *   onConfirm: (project: object) => Promise<void> | void,
 *   disabled?: boolean,
 * }} props
 */
function CloseProjectDialog({ project, onConfirm, disabled = false }) {
  const [open, setOpen] = useState(false);
  const actions = closeProjectDialogActions({ project, onConfirm, setOpen });

  return (
    <AlertDialog open={open} onOpenChange={actions.changeOpen}>
      <AlertDialogTrigger
        disabled={disabled}
        aria-label={`${project.name} abschliessen`}
        render={<Button type="button" variant="outline" size="sm" />}
      >
        <Check aria-hidden="true" data-icon="inline-start" />
        Abschliessen
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Projekt "{project.name}" abschliessen?</AlertDialogTitle>
          <AlertDialogDescription>
            Nach dem Abschluss lässt sich das Projekt nicht mehr bearbeiten.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Abbrechen</AlertDialogCancel>
          <AlertDialogAction disabled={disabled} onClick={actions.confirm}>
            Bestätigen
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default CloseProjectDialog;
