import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import DayList from "@/components/DayList";
import { useDayList } from "@/hooks/useDayList";
import { GENERAL_ERROR, formErrorsFrom } from "@/lib/formErrors";
import { formatDate } from "@/lib/timeFormat";

/**
 * Seite "Zeiten" mit der Tagesliste (US-23).
 *
 * Sie beginnt mit dem heutigen Tag. Welcher Tag das ist, bestimmt das Backend (FR-26).
 * Mit "Vorheriger Tag" und "Nächster Tag" blättert sie (AK-23.5).
 * Die Nachbartage liefert das Backend mit. Das Frontend rechnet nicht mit Daten.
 */
function TimesPage() {
  // undefined: heute. Sonst der gewählte Tag im Format JJJJ-MM-TT.
  const [date, setDate] = useState(undefined);
  const { dayList, isLoading, error, reload } = useDayList(date);

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold">Zeiten</h2>
        <DayNavigation dayList={dayList} onSelect={setDate} disabled={isLoading} />
      </div>

      <TimesContent dayList={dayList} isLoading={isLoading} loadError={error} onReload={reload} />
    </section>
  );
}

/**
 * Angezeigter Tag mit den Knöpfen zum Blättern (AK-23.5).
 * Solange noch kein Tag geladen ist oder ein Tag lädt, sind die Knöpfe gesperrt.
 *
 * @param {{
 *   dayList: import("@/api/timeEntryApi").DayList | undefined,
 *   onSelect: (date: string) => void,
 *   disabled: boolean,
 * }} props
 */
export function DayNavigation({ dayList, onSelect, disabled }) {
  const unavailable = disabled || dayList === undefined;

  let title = "";
  if (dayList !== undefined) {
    title = formatDate(dayList.date);
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={unavailable}
        onClick={() => onSelect(dayList.previousDate)}
      >
        <ChevronLeft aria-hidden="true" data-icon="inline-start" />
        Vorheriger Tag
      </Button>
      <h3 className="min-w-28 text-center font-medium" aria-live="polite">{title}</h3>
      <Button
        variant="outline"
        size="sm"
        disabled={unavailable}
        onClick={() => onSelect(dayList.nextDate)}
      >
        Nächster Tag
        <ChevronRight aria-hidden="true" data-icon="inline-end" />
      </Button>
    </div>
  );
}

/**
 * Inhalt unter dem Titel: Ladeanzeige, Fehler beim Laden oder die Tagesliste.
 * Beim Blättern zeigt SWR die bisherige Liste weiter. Die Ladeanzeige erscheint nur beim ersten Laden.
 */
export function TimesContent({ dayList, isLoading, loadError, onReload }) {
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

  if (dayList === undefined) {
    if (isLoading) {
      return (
        <p role="status" className="text-muted-foreground">
          Zeiten werden geladen ...
        </p>
      );
    }
    return null;
  }

  return <DayList dayList={dayList} />;
}

export default TimesPage;
