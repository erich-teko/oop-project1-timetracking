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
 * @param {{ dayList: import("@/api/timeEntryApi").DayList }} props
 */
function DayList({ dayList }) {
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
            <TableCell className="whitespace-normal">{entry.description}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell colSpan={2}>Tagessumme</TableCell>
          <TableCell className="text-right" data-testid="day-total">{formatDuration(dayList.totalMinutes)}</TableCell>
          <TableCell colSpan={3} />
        </TableRow>
      </TableFooter>
    </Table>
  );
}

export default DayList;
