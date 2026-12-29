import { useState } from "react";
import { Button } from "@/components/ui/button";
import WeekNavigation from "@/components/WeekNavigation";
import WeekReport from "@/components/WeekReport";
import { useDayList } from "@/hooks/useDayList";
import { useWeekReport } from "@/hooks/useWeekReport";
import { GENERAL_ERROR, formErrorsFrom } from "@/lib/formErrors";

/**
 * Bereich "Wochenauswertung" auf der Seite "Auswertungen" (US-24).
 *
 * Er beginnt mit der aktuellen Woche. Welche das ist, bestimmt das Backend (A-23, FR-26).
 * Die Nachbarwochen liefert das Backend mit. Das Frontend rechnet nicht mit Daten.
 */
function WeekReportSection() {
  // undefined: aktuelle Woche. Sonst ein Tag der gewählten Woche im Format JJJJ-MM-TT.
  const [date, setDate] = useState(undefined);
  const { weekReport, isLoading, error, reload } = useWeekReport(date);
  // Heute laut Backend, für den Knopf "Diese Woche" und die Markierung im Kalender.
  const { dayList: todayList } = useDayList();

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <h3 className="text-xl font-semibold">Wochenauswertung</h3>
        <WeekNavigation
          weekReport={weekReport}
          today={todayList?.date}
          onSelect={setDate}
          onCurrentWeek={() => setDate(undefined)}
          disabled={isLoading}
        />
      </div>

      <WeekReportContent weekReport={weekReport} isLoading={isLoading} loadError={error} onReload={reload} />
    </section>
  );
}

/**
 * Inhalt unter dem Titel: Ladeanzeige, Fehler beim Laden (NFR-03) oder die Auswertung.
 * Beim Blättern zeigt SWR die bisherige Woche weiter. Die Ladeanzeige erscheint nur beim ersten Laden.
 */
export function WeekReportContent({ weekReport, isLoading, loadError, onReload }) {
  if (loadError) {
    return (
      <div role="alert" className="flex items-center justify-between gap-4 rounded-md border border-destructive/50 bg-destructive/10 p-4 text-destructive">
        <p>{formErrorsFrom(loadError, [])[GENERAL_ERROR]}</p>
        <Button variant="outline" onClick={() => onReload()}>
          Erneut laden
        </Button>
      </div>
    );
  }

  if (weekReport === undefined) {
    if (isLoading) {
      return (
        <p role="status" className="text-muted-foreground">
          Auswertung wird geladen ...
        </p>
      );
    }
    return null;
  }

  return <WeekReport weekReport={weekReport} />;
}

export default WeekReportSection;
