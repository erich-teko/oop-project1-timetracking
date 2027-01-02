import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatDuration, formatEntryEnd } from "@/lib/timeFormat";

const EMPTY_MESSAGE = "Keine Zeiten in diesem Zeitraum";
const NO_DESCRIPTION_MESSAGE = "Keine Auftragsbeschreibung erfasst.";

/**
 * Projektauswertung für einen Zeitraum, als Nachweis für den Kunden (US-25).
 *
 * Oben stehen Kunde, Projektname und Auftragsbeschreibung (AK-25.5), danach das Budget des ganzen Projekts (AK-25.2)
 * und die Einträge im Zeitraum mit ihrer Summe (AK-25.1).
 * Alle Summen und die Reihenfolge kommen vom Backend.
 *
 * @param {{ report: import("@/api/reportApi").ProjectReport }} props
 */
function ProjectReport({ report }) {
  const { project, startDate, endDate, totalMinutes, entries } = report;

  return (
    <article className="rounded-lg border p-4 sm:p-6" aria-label={`Auswertung ${project.name}`}>
      <header className="mb-6">
        <p className="text-muted-foreground" data-testid="report-customer">{project.customerName}</p>
        <h3 className="text-xl font-semibold wrap-anywhere">{project.name}</h3>
        <p className="mt-2 max-w-prose whitespace-pre-wrap wrap-anywhere">
          {project.description || NO_DESCRIPTION_MESSAGE}
        </p>
      </header>

      <ProjectBudget project={project} />

      <h4 className="mb-2 font-medium">
        Zeiten vom {formatDate(startDate)} bis {formatDate(endDate)}
      </h4>
      <ReportEntries entries={entries} totalMinutes={totalMinutes} />
    </article>
  );
}

/** Ist-Zeit, Zielstunden und Verbrauch des ganzen Projekts, nicht nur des Zeitraums (AK-25.2, FR-17). */
function ProjectBudget({ project }) {
  let percentClass = "text-2xl font-semibold";
  if (project.isOverBudget) {
    percentClass = "text-2xl font-semibold text-destructive";
  }

  return (
    <section className="mb-6">
      <h4 className="mb-2 font-medium">Ganzes Projekt</h4>
      <dl className="flex flex-wrap gap-x-10 gap-y-4">
        <Figure label="Ist-Zeit (h:mm)">
          <span className="text-2xl font-semibold">{formatDuration(project.actualMinutes)}</span>
        </Figure>
        <Figure label="Zielstunden">
          <span className="text-2xl font-semibold">{project.targetHours}</span>
        </Figure>
        <Figure label="Budgetverbrauch">
          <span className={percentClass}>{`${project.budgetPercent} %`}</span>
          {project.isOverBudget && <span className="block text-xs text-destructive">Budget überschritten</span>}
        </Figure>
      </dl>
    </section>
  );
}

function Figure({ label, children }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="tabular-nums">{children}</dd>
    </div>
  );
}

/** Einträge im Zeitraum. Die Summe erscheint immer, auch ohne Einträge (AK-25.1). */
function ReportEntries({ entries, totalMinutes }) {
  if (entries.length === 0) {
    return (
      <>
        <p className="text-muted-foreground">{EMPTY_MESSAGE}</p>
        <p className="mt-4 font-medium">
          Summe <span data-testid="report-total">{formatDuration(totalMinutes)}</span>
        </p>
      </>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Datum</TableHead>
          <TableHead>Beginn</TableHead>
          <TableHead>Ende</TableHead>
          <TableHead>Beschreibung</TableHead>
          <TableHead className="text-right">Dauer</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => (
          <TableRow key={entry.id}>
            <TableCell>{formatDate(entry.startDate)}</TableCell>
            <TableCell>{entry.startTime}</TableCell>
            <TableCell>{formatEntryEnd(entry, entry.startDate)}</TableCell>
            <TableCell className="min-w-40 whitespace-pre-wrap wrap-anywhere">{entry.description}</TableCell>
            <TableCell className="text-right tabular-nums">
              <EntryDuration entry={entry} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell colSpan={4}>Summe</TableCell>
          <TableCell className="text-right tabular-nums" data-testid="report-total">
            {formatDuration(totalMinutes)}
          </TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}

/** Anteil am Zeitraum. Die ganze Dauer steht darunter, wenn sie davon abweicht (AK-25.4). */
function EntryDuration({ entry }) {
  return (
    <>
      {formatDuration(entry.periodMinutes)}
      {entry.periodMinutes !== entry.durationMinutes && (
        <span className="block text-xs text-muted-foreground">gesamt {formatDuration(entry.durationMinutes)}</span>
      )}
    </>
  );
}

export default ProjectReport;
