import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const TEXTAREA_CLASS =
  "w-full rounded-lg border border-input bg-background px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive";

/**
 * Mehrzeiliges Textfeld mit Beschriftung und Fehlermeldung, das Gegenstück zu FormField (NFR-03).
 * Alle weiteren Eigenschaften (name, value, onChange, maxLength ...) gehen an die textarea.
 *
 * @param {{ id: string, label: string, error?: string, minHeight?: string }} props minHeight ist eine Klasse von Tailwind
 */
function TextareaField({ id, label, error, minHeight = "min-h-24", ...textareaProps }) {
  const errorId = `${id}-error`;

  let describedBy;
  if (error) {
    describedBy = errorId;
  }

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <textarea
        id={id}
        className={cn(TEXTAREA_CLASS, minHeight)}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        {...textareaProps}
      />
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export default TextareaField;
