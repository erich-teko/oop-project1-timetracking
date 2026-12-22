import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import DeleteTimeEntryDialog from "@/components/DeleteTimeEntryDialog";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDuration, formatEntryEnd } from "@/lib/timeFormat";

const EMPTY_MESSAGE = "Keine Zeiten an diesem Tag";

/**
 * Tagesliste (US-23) mit Beginn, Ende, Dauer, Kunde, Projekt und Beschreibung (AK-23.1).
 *
 * Die Reihenfolge kommt sortiert vom Backend. Die Liste übernimmt sie unverändert.
 * Die Tagessumme erscheint immer, auch ohne Einträge. Ein Eintrag vom Vortag über Mitternacht
 * zählt in der Summe mit, steht aber nicht in der Liste (AK-23.3).
 *
 * Zeiten abgeschlossener Projekte bieten keine Aktionen an (AK-17.3, AK-18.3).
 *
 * @param {{
 *   dayList: import("@/api/timeEntryApi").DayList,
 *   onEdit: (entry: import("@/api/timeEntryApi").DayListEntry) => void,
 *   onDelete: (entry: import("@/api/timeEntryApi").DayListEntry) => void,
 *   disabled?: boolean,
 * }} props
 */
function DayList({ dayList, onEdit, onDelete, disabled = false }) {
  if (dayList.entries.length === 0) {
    return (
      <>
        <p className="text-muted-foreground">{EMPTY_MESSAGE}</p>
        <p className="mt-4 font-medium">
          Tagessumme <span data-testid="day-total">{formatDuration(dayList.totalMinutes)}</span>
        </p>
      </>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Beginn</TableHead>
          <TableHead>Ende</TableHead>
          <TableHead className="text-right">Dauer</TableHead>
          <TableHead>Kunde</TableHead>
          <TableHead>Projekt</TableHead>
          <TableHead>Beschreibung</TableHead>
          <TableHead className="text-right">Aktionen</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {dayList.entries.map((entry) => (
          <TableRow key={entry.id}>
            <TableCell>{entry.startTime}</TableCell>
            <TableCell>{formatEntryEnd(entry, dayList.date)}</TableCell>
            <TableCell className="text-right">{formatDuration(entry.durationMinutes)}</TableCell>
            <TableCell>{entry.customerName}</TableCell>
            <TableCell>{entry.projectName}</TableCell>
            <TableCell className="min-w-40 whitespace-pre-wrap wrap-anywhere">{entry.description}</TableCell>
            <TableCell>
              <EntryActions entry={entry} onEdit={onEdit} onDelete={onDelete} disabled={disabled} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell colSpan={2}>Tagessumme</TableCell>
          <TableCell className="text-right" data-testid="day-total">{formatDuration(dayList.totalMinutes)}</TableCell>
          <TableCell colSpan={4} />
        </TableRow>
      </TableFooter>
    </Table>
  );
}

/** Knöpfe einer Zeile. Ob das Projekt abgeschlossen ist, bestimmt das Backend (FR-16). */
function EntryActions({ entry, onEdit, onDelete, disabled }) {
  if (entry.projectClosed) {
    return null;
  }

  return (
    <div className="flex justify-end gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        aria-label={`${entry.projectName} ab ${entry.startTime} bearbeiten`}
        onClick={() => onEdit(entry)}
      >
        <Pencil aria-hidden="true" data-icon="inline-start" />
        Bearbeiten
      </Button>
      <DeleteTimeEntryDialog entry={entry} onConfirm={onDelete} disabled={disabled} />
    </div>
  );
}

export default DayList;
