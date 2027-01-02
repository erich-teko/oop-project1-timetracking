import { useState } from "react";
import { getProjectReport } from "@/api/reportApi";
import { Button } from "@/components/ui/button";
import ProjectReport from "@/components/ProjectReport";
import ProjectReportForm from "@/components/ProjectReportForm";
import { useDayList } from "@/hooks/useDayList";
import { useProjects } from "@/hooks/useProjects";
import { GENERAL_ERROR, formErrorsFrom } from "@/lib/formErrors";
import { reportProjectOptions } from "@/lib/projectReportFormRules";

/**
 * Seite "Projektauswertung" (US-25).
 * Die Auswertung erscheint erst nach "Auswerten" (A-25).
 */
function ProjectReportPage() {
  const { projects, customers, isLoading, error, reload } = useProjects();
  // Heute laut Backend, für die Markierung im Kalender (FR-26).
  const { dayList: todayList } = useDayList();
  const [report, setReport] = useState(null);

  return (
    <section>
      <h2 className="mb-4 text-2xl font-semibold">Projektauswertung</h2>
      <ProjectReportContent
        projects={reportProjectOptions(projects, customers)}
        today={todayList?.date}
        isLoading={isLoading}
        loadError={error}
        onReload={reload}
        report={report}
        onSubmit={getProjectReport}
        onResult={setReport}
      />
    </section>
  );
}

/**
 * Inhalt unter dem Titel: Ladeanzeige, Fehler beim Laden der Projekte (NFR-03) oder Formular mit Auswertung.
 * SWR lädt die Projekte auch im Hintergrund neu. Schlägt das fehl, bleibt das Formular mit den Eingaben stehen.
 */
export function ProjectReportContent({ projects, today, isLoading, loadError, onReload, report, onSubmit, onResult }) {
  if (loadError && projects.length === 0) {
    return (
      <div role="alert" className="flex items-center justify-between gap-4 rounded-md border border-destructive/50 bg-destructive/10 p-4 text-destructive">
        <p>{formErrorsFrom(loadError, [])[GENERAL_ERROR]}</p>
        <Button variant="outline" onClick={() => onReload()}>
          Erneut laden
        </Button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <p role="status" className="text-muted-foreground">
        Projekte werden geladen ...
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <ProjectReportForm projects={projects} today={today} onSubmit={onSubmit} onResult={onResult} />
      {report !== null && <ProjectReport report={report} />}
    </div>
  );
}

export default ProjectReportPage;
