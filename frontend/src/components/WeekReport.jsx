import ProjectRing from "@/components/ProjectRing";
import WeekdayBars from "@/components/WeekdayBars";
import { formatDuration } from "@/lib/timeFormat";

const EMPTY_MESSAGE = "Keine Zeiten in dieser Woche";

/**
 * Wochenauswertung (US-24): Balken pro Wochentag mit Wochensumme (AK-24.1) und Ring pro Projekt (AK-24.2).
 * Alle Summen und die Reihenfolge kommen vom Backend.
 *
 * @param {{ weekReport: import("@/api/reportApi").WeekReport }} props
 */
function WeekReport({ weekReport }) {
  const { days, projects, totalMinutes } = weekReport;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <Panel title="Pro Tag">
        <p className="mb-4">
          <span className="text-4xl font-semibold" data-testid="week-total">{formatDuration(totalMinutes)}</span>
          <span className="ml-2 text-muted-foreground">Wochensumme</span>
        </p>
        <WeekdayBars days={days} />
      </Panel>
      <Panel title="Pro Projekt">
        {projects.length === 0 && <p className="text-muted-foreground">{EMPTY_MESSAGE}</p>}
        {projects.length > 0 && <ProjectRing projects={projects} totalMinutes={totalMinutes} />}
      </Panel>
    </div>
  );
}

function Panel({ title, children }) {
  return (
    <section className="min-w-0 rounded-lg border p-4 sm:p-6">
      <h4 className="mb-4 font-medium">{title}</h4>
      {children}
    </section>
  );
}

export default WeekReport;
