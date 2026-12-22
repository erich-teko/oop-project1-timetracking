import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { de } from "react-day-picker/locale/de";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { dateFromIso, isoFromDate, weekdayOf } from "@/lib/calendarDate";
import { formatDate } from "@/lib/timeFormat";

/**
 * Auswahl des angezeigten Tages (AK-23.5): ein Tag zurück oder vor, ein Tag aus dem Kalender oder heute.
 *
 * Die Nachbartage und den heutigen Tag liefert das Backend (FR-26).
 * Solange noch kein Tag geladen ist oder ein Tag lädt, sind die Knöpfe gesperrt.
 *
 * @param {{
 *   dayList: import("@/api/timeEntryApi").DayList | undefined,
 *   today: string | undefined,
 *   onSelect: (date: string) => void,
 *   onToday: () => void,
 *   disabled: boolean,
 * }} props today ist der heutige Tag im Format JJJJ-MM-TT
 */
function DayNavigation({ dayList, today, onSelect, onToday, disabled }) {
  const unavailable = disabled || dayList === undefined;

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="icon"
        aria-label="Vorheriger Tag"
        disabled={unavailable}
        onClick={() => onSelect(dayList.previousDate)}
      >
        <ChevronLeft aria-hidden="true" />
      </Button>
      <DayPicker date={dayList?.date} today={today} onSelect={onSelect} disabled={unavailable} />
      <Button
        variant="outline"
        size="icon"
        aria-label="Nächster Tag"
        disabled={unavailable}
        onClick={() => onSelect(dayList.nextDate)}
      >
        <ChevronRight aria-hidden="true" />
      </Button>
      <Button variant="outline" disabled={unavailable || dayList.date === today} onClick={onToday}>
        Heute
      </Button>
    </div>
  );
}

/** Zeigt den Tag, zum Beispiel "Mo, 23.11.2026" (NFR-08). Ein Klick öffnet den Kalender. */
function DayPicker({ date, today, onSelect, disabled }) {
  const [open, setOpen] = useState(false);

  function handleSelect(selected) {
    setOpen(false);
    onSelect(isoFromDate(selected));
  }

  let label = "";
  if (date !== undefined) {
    label = `${weekdayOf(date)}, ${formatDate(date)}`;
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger disabled={disabled} render={<Button variant="outline" className="min-w-40 tabular-nums" />}>
        <CalendarDays aria-hidden="true" data-icon="inline-start" />
        <span aria-live="polite">{label}</span>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" aria-label="Tag auswählen">
        {date !== undefined && <DayCalendar date={date} today={today} onSelect={handleSelect} />}
      </PopoverContent>
    </Popover>
  );
}

/** Monatskalender auf Deutsch, Woche ab Montag. */
export function DayCalendar({ date, today, onSelect }) {
  const selected = dateFromIso(date);

  let todayDate;
  if (today !== undefined) {
    todayDate = dateFromIso(today);
  }

  return (
    <Calendar
      mode="single"
      required
      autoFocus
      locale={de}
      selected={selected}
      defaultMonth={selected}
      today={todayDate}
      onSelect={onSelect}
    />
  );
}

export default DayNavigation;
