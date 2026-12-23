import { formatDate, formatDuration } from "@/lib/timeFormat";

/** Namen der Wochentage. Das Backend liefert die Tage immer von Montag bis Sonntag (AK-24.1). */
const WEEKDAYS = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const SHORT_NAME_LENGTH = 2;
/** "23.11." aus "23.11.2026". Das Jahr steht in der Auswahl der Woche. */
const DAY_AND_MONTH_LENGTH = 6;

/**
 * Balken pro Wochentag mit der Dauer darüber (AK-24.1). Der längste Tag füllt die ganze Höhe.
 * @param {{ days: import("@/api/reportApi").WeekReport["days"] }} props
 */
function WeekdayBars({ days }) {
  const longest = Math.max(...days.map((day) => day.totalMinutes));

  return (
    <ol className="grid grid-cols-7" aria-label="Stunden pro Wochentag">
      {days.map((day, index) => (
        <DayBar key={day.date} name={WEEKDAYS[index]} day={day} longest={longest} />
      ))}
    </ol>
  );
}

function DayBar({ name, day, longest }) {
  const date = formatDate(day.date);
  const duration = formatDuration(day.totalMinutes);
  const isEmpty = day.totalMinutes === 0;

  let durationClass = "font-medium";
  if (isEmpty) {
    durationClass = "text-muted-foreground";
  }

  return (
    <li className="group flex flex-col text-center text-sm" title={`${name}, ${date}: ${duration}`}>
      <div className="flex h-52 flex-col items-center justify-end border-b border-foreground/25">
        <span className={`mb-1 leading-5 tabular-nums ${durationClass}`}>{duration}</span>
        {!isEmpty && (
          <div
            data-testid="day-bar"
            className="min-h-0.5 w-6 rounded-t bg-chart-3 transition-[filter] group-hover:brightness-115 sm:w-8"
            style={{ height: `calc((100% - 1.5rem) * ${day.totalMinutes / longest})` }}
          />
        )}
      </div>
      <span className="mt-2">
        <span aria-hidden="true">{name.slice(0, SHORT_NAME_LENGTH)}</span>
        <span className="sr-only">{name}</span>
      </span>
      <span className="text-[0.625rem] text-muted-foreground tabular-nums sm:text-xs">{date.slice(0, DAY_AND_MONTH_LENGTH)}</span>
    </li>
  );
}

export default WeekdayBars;
