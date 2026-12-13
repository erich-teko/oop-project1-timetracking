import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Eingabefeld mit Beschriftung und Fehlermeldung (NFR-03).
 *
 * Die Meldung steht direkt unter dem Feld. aria-invalid und aria-describedby
 * verknüpfen sie mit dem Feld, damit auch Screenreader sie vorlesen.
 * Alle weiteren Eigenschaften (type, value, onChange, autoComplete ...) gehen an das Input.
 */
function FormField({ id, label, error, ...inputProps }) {
  const errorId = `${id}-error`;

  let describedBy;
  if (error) {
    describedBy = errorId;
  }

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        {...inputProps}
      />
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export default FormField;