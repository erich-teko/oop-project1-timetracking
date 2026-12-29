import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { de } from "react-day-picker/locale/de";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { dateFromIso, periodFromRange, rangeFromPeriod } from "@/lib/calendarDate";
import { formatDate } from "@/lib/timeFormat";

const EMPTY_LABEL = "Zeitraum auswählen";
const FROM_HINT = "Von-Datum anklicken";
const TO_HINT = "Bis-Datum anklicken, für einen einzelnen Tag denselben Tag nochmals";

/**
 * Zeitraum mit Beschriftung und Fehlermeldung (NFR-03), gleich gestaltet wie die Auswahl der Woche.
 * Der Knopf zeigt den Zeitraum, zum Beispiel "01.11.2026 – 30.11.2026" (NFR-08). Ein Klick öffnet den Kalender.
 *
 * @param {{
 *   id: string,
 *   label: string,
 *   from: string,
 *   to: string,
 *   today: string | undefined,
 *   error?: string,
 *   onSelect: (period: { from: string, to: string }) => void,
 *   disabled: boolean,
 * }} props from und to haben das Format JJJJ-MM-TT, ohne Auswahl sind beide leer. today ist der heutige Tag.
 */
function PeriodField({ id, label, from, to, today, error, onSelect, disabled }) {
  const [open, setOpen] = useState(false);
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;

  function handleSelect(period) {
    setOpen(false);
    onSelect(period);
  }

  let describedBy;
  if (error) {
    describedBy = errorId;
  }

  let text = EMPTY_LABEL;
  let textClass = "text-muted-foreground";
  if (from !== "") {
    text = `${formatDate(from)} – ${formatDate(to)}`;
    textClass = undefined;
  }

  return (
    <div className="grid gap-1.5">
      <Label id={labelId} htmlFor={id}>{label}</Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          id={id}
          disabled={disabled}
          aria-labelledby={`${labelId} ${id}`}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          render={<Button variant="outline" className="w-full justify-start tabular-nums" />}
        >
          <CalendarDays aria-hidden="true" data-icon="inline-start" />
          <span className={textClass}>{text}</span>
        </PopoverTrigger>
        <PopoverContent className="w-auto gap-0 p-0" aria-label={EMPTY_LABEL}>
          <PeriodCalendar from={from} to={to} today={today} onSelect={handleSelect} />
        </PopoverContent>
      </Popover>
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Monatskalender auf Deutsch, Woche ab Montag. Der erste Klick setzt den Beginn, der zweite das Ende (A-25).
 * Liegt der zweite Tag vor dem ersten, tauscht der Kalender die beiden. Von und Bis sind so nie vertauscht.
 *
 * Erst der ganze Zeitraum geht an das Formular. Wer den Kalender nach dem ersten Klick schliesst,
 * behält den bisherigen Zeitraum.
 */
export function PeriodCalendar({ from, to, today, onSelect }) {
  const [range, setRange] = useState(() => rangeFromPeriod({ from, to }));

  function handleSelect(selected) {
    setRange(selected);
    const period = periodFromRange(selected);
    if (period !== null) {
      onSelect(period);
    }
  }

  let todayDate;
  if (today !== undefined) {
    todayDate = dateFromIso(today);
  }

  let hint = FROM_HINT;
  if (range !== undefined && range.to === undefined) {
    hint = TO_HINT;
  }

  return (
    <>
      <Calendar
        mode="range"
        required
        resetOnSelect
        autoFocus
        locale={de}
        selected={range}
        defaultMonth={range?.from}
        today={todayDate}
        onSelect={handleSelect}
      />
      {/* w-0 und min-w-full: Der Hinweis bricht um und macht den Kalender nicht breiter. */}
      <p aria-live="polite" className="w-0 min-w-full px-3 pb-3 text-xs text-muted-foreground">
        {hint}
      </p>
    </>
  );
}

export default PeriodField;
