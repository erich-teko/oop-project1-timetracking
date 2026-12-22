import { Input } from "@/components/ui/input";

/**
 * Datum und Uhrzeit nebeneinander, mit einer gemeinsamen Beschriftung und Fehlermeldung (NFR-03).
 * Die Felder heissen `${name}Date` und `${name}Time`, zum Beispiel "startDate" und "startTime".
 * Die Werte bleiben lokale Werte. Das Frontend rechnet nicht mit Zeitzonen (ADR-05).
 *
 * @param {{
 *   id: string,
 *   name: "start" | "end",
 *   label: string,
 *   date: string,
 *   time: string,
 *   hint?: string,
 *   error?: string,
 *   onChange: (event: object) => void,
 *   disabled: boolean,
 * }} props
 */
function DateTimeField({ id, name, label, date, time, hint, error, onChange, disabled }) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  const descriptionIds = [];
  if (hint) {
    descriptionIds.push(hintId);
  }
  if (error) {
    descriptionIds.push(errorId);
  }

  const inputProps = {
    onChange,
    disabled,
    "aria-invalid": Boolean(error),
    "aria-describedby": descriptionIds.join(" ") || undefined,
  };

  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1.5 text-sm leading-none font-medium">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        <Input id={`${id}-date`} name={`${name}Date`} type="date" aria-label={`${label}: Datum`} value={date} {...inputProps} />
        <Input id={`${id}-time`} name={`${name}Time`} type="time" aria-label={`${label}: Uhrzeit`} value={time} {...inputProps} />
      </div>
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export default DateTimeField;
