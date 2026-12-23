import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { de } from "react-day-picker/locale/de";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { dateFromIso, isoFromDate } from "@/lib/calendarDate";
import { formatDate } from "@/lib/timeFormat";

/**
 * Auswahl der angezeigten Woche (A-23), gleich aufgebaut wie die Auswahl des Tages auf der Seite "Zeiten":
 * eine Woche zurück oder vor, eine Woche aus dem Kalender oder die aktuelle Woche.
 *
 * Die Nachbarwochen und den heutigen Tag liefert das Backend (FR-26).
 * Solange noch keine Woche geladen ist oder eine Woche lädt, sind die Knöpfe gesperrt.
 *
 * @param {{
 *   weekReport: import("@/api/reportApi").WeekReport | undefined,
 *   today: string | undefined,
 *   onSelect: (date: string) => void,
 *   onCurrentWeek: () => void,
 *   disabled: boolean,
 * }} props today ist der heutige Tag im Format JJJJ-MM-TT
 */
function WeekNavigation({ weekReport, today, onSelect, onCurrentWeek, disabled }) {
  const unavailable = disabled || weekReport === undefined;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        size="icon"
        aria-label="Vorherige Woche"
        disabled={unavailable}
        onClick={() => onSelect(weekReport.previousDate)}
      >
        <ChevronLeft aria-hidden="true" />
      </Button>
      <WeekPicker weekReport={weekReport} today={today} onSelect={onSelect} disabled={unavailable} />
      <Button
        variant="outline"
        size="icon"
        aria-label="Nächste Woche"
        disabled={unavailable}
        onClick={() => onSelect(weekReport.nextDate)}
      >
        <ChevronRight aria-hidden="true" />
      </Button>
      <Button variant="outline" disabled={unavailable || isInWeek(today, weekReport)} onClick={onCurrentWeek}>
        Diese Woche
      </Button>
    </div>
  );
}

/** Daten im Format JJJJ-MM-TT lassen sich als Text vergleichen. */
function isInWeek(date, { startDate, endDate }) {
  return date >= startDate && date <= endDate;
}

/** Zeigt die Woche, zum Beispiel "23.11.2026 – 29.11.2026" (NFR-08). Ein Klick öffnet den Kalender. */
function WeekPicker({ weekReport, today, onSelect, disabled }) {
  const [open, setOpen] = useState(false);

  function handleSelect(date) {
    setOpen(false);
    onSelect(date);
  }

  let label = "";
  if (weekReport !== undefined) {
    label = `${formatDate(weekReport.startDate)} – ${formatDate(weekReport.endDate)}`;
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger disabled={disabled} render={<Button variant="outline" className="min-w-56 tabular-nums" />}>
        <CalendarDays aria-hidden="true" data-icon="inline-start" />
        <span aria-live="polite">{label}</span>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" aria-label="Woche auswählen">
        {weekReport !== undefined && <WeekCalendar weekReport={weekReport} today={today} onSelect={handleSelect} />}
      </PopoverContent>
    </Popover>
  );
}

/**
 * Monatskalender auf Deutsch, die angezeigte Woche ist markiert.
 * Ein Klick auf einen Tag wählt seine Woche. Welche das ist, bestimmt das Backend (FR-26).
 */
export function WeekCalendar({ weekReport, today, onSelect }) {
  const monday = dateFromIso(weekReport.startDate);

  let todayDate;
  if (today !== undefined) {
    todayDate = dateFromIso(today);
  }

  return (
    <Calendar
      mode="range"
      autoFocus
      locale={de}
      selected={{ from: monday, to: dateFromIso(weekReport.endDate) }}
      defaultMonth={monday}
      today={todayDate}
      onSelect={(_range, clickedDay) => onSelect(isoFromDate(clickedDay))}
    />
  );
}

export default WeekNavigation;
