import { Label } from "@/components/ui/label";

const SELECT_CLASS =
  "h-8 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 py-1 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive md:text-sm";

/**
 * Auswahlfeld mit Beschriftung und Fehlermeldung, das Gegenstück zu FormField (NFR-03).
 * Die erste Auswahl ist leer und heisst "Bitte auswählen".
 * Alle weiteren Eigenschaften (name, value, onChange, disabled ...) gehen an das select.
 *
 * @param {{
 *   id: string,
 *   label: string,
 *   error?: string,
 *   options: Array<{ value: number | string, label: string }>,
 * }} props
 */
function SelectField({ id, label, error, options, ...selectProps }) {
  const errorId = `${id}-error`;

  let describedBy;
  if (error) {
    describedBy = errorId;
  }

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        className={SELECT_CLASS}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        {...selectProps}
      >
        <option value="">Bitte auswählen</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export default SelectField;
