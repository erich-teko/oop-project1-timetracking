import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openReminderText } from "@/lib/timeFormat";

/**
 * Hinweis auf eine vergessene laufende Zeit von einem früheren Tag (US-19, FR-21),
 * zum Beispiel "Offene Zeit seit 22.11.2026 17:00" (AK-19.1).
 *
 * Ohne Hinweis zeigt die Komponente nichts. Ist die Zeit abgeschlossen, liefert das Backend
 * keinen Hinweis mehr und die Komponente verschwindet (AK-19.3).
 *
 * Der Link zum Bearbeiten (AK-19.2) erscheint nur, wenn onEdit übergeben wird.
 * Das Bearbeiten kommt mit US-17. Bis dahin übergibt MainLayout kein onEdit.
 *
 * @param {{
 *   reminder: import("@/api/timeEntryApi").OpenReminder | null,
 *   onEdit?: (entryId: number) => void,
 * }} props
 */
function OpenEntryReminder({ reminder, onEdit }) {
  if (!reminder) {
    return null;
  }

  return (
    <div
      role="status"
      className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-md border border-amber-500/50 bg-amber-500/10 p-4"
    >
      <p className="flex items-center gap-2 font-medium">
        <Clock aria-hidden="true" className="size-4" />
        {openReminderText(reminder)}
      </p>
      <EditLink reminder={reminder} onEdit={onEdit} />
    </div>
  );
}

/** Link zum Bearbeiten der offenen Zeit (AK-19.2), nur mit onEdit. */
function EditLink({ reminder, onEdit }) {
  if (onEdit === undefined) {
    return null;
  }
  return (
    <Button variant="link" onClick={() => onEdit(reminder.id)}>
      Eintrag bearbeiten
    </Button>
  );
}

export default OpenEntryReminder;
