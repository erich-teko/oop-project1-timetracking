import { useState } from "react";
import { Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import ErrorBanner from "@/components/ErrorBanner";
import SelectField from "@/components/SelectField";
import TextareaField from "@/components/TextareaField";
import { GENERAL_ERROR } from "@/lib/formErrors";
import { submitOnCtrlEnter } from "@/lib/submitOnCtrlEnter";
import {
  STOPWATCH_FIELD_NAMES,
  emptyStopwatchValues,
  selectableProjectId,
  stopwatchValuesForApi,
  validateStopwatch,
} from "@/lib/stopwatchFormRules";
import { submitForm } from "@/lib/submitForm";
import { MAX_DESCRIPTION_LENGTH, withoutErrorsOf } from "@/lib/timeEntryFormRules";
import { runningSinceText } from "@/lib/timeFormat";

const NO_PROJECT_MESSAGE = 'Zum Starten zuerst unter "Projekte" ein Projekt erfassen.';

/** Beim Stoppen gibt es keine Eingaben zu prüfen. */
function noErrors() {
  return {};
}

/**
 * Stoppuhr zum Starten (US-14) und Stoppen (US-15) einer Zeit.
 *
 * "Starten" ist immer verfügbar. Läuft schon eine Zeit, beendet das Backend sie (AK-14.2).
 * "Stoppen" erscheint nur, wenn eine Zeit läuft (AK-15.3).
 * Die Beschreibung ist mehrzeilig (A-22). Enter ergibt eine neue Zeile, Ctrl+Enter startet.
 * Nach dem Klick steht die Meldung des Backends unter dem Formular (AK-14.2, AK-15.2).
 * Fehler erscheinen beim betroffenen Feld, andere über der Stoppuhr (NFR-03).
 *
 * @param {{
 *   running: import("@/api/stopwatchApi").RunningEntry | null | undefined,
 *   projects: Array<{ value: number, label: string }> | undefined,
 *   loadError?: string | null,
 *   onStart: (values: { projectId: number, description: string }) => Promise<{ message: string }>,
 *   onStop: () => Promise<{ message: string }>,
 * }} props undefined heisst bei running und projects: noch nicht geladen. loadError ist die Meldung, wenn das scheitert.
 */
function Stopwatch({ running, projects, loadError, onStart, onStop }) {
  const [inputs, setValues] = useState(emptyStopwatchValues);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isLoadingProjects = projects === undefined;

  let options = [];
  if (!isLoadingProjects) {
    options = projects;
  }
  const values = { ...inputs, projectId: selectableProjectId(inputs.projectId, options) };

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => withoutErrorsOf(current, name));
  }

  /** Gemeinsamer Ablauf für beide Knöpfe. Liefert true, wenn die Anfrage gelungen ist. */
  async function run(form) {
    setMessage("");
    setIsSubmitting(true);
    const { result, errors: newErrors } = await submitForm({ values, fieldNames: STOPWATCH_FIELD_NAMES, ...form });
    setIsSubmitting(false);
    setErrors(newErrors);
    if (result === null) {
      return false;
    }
    setMessage(result.message);
    return true;
  }

  async function handleStart(event) {
    event.preventDefault();
    const started = await run({
      validate: validateStopwatch,
      submit: (submitted) => onStart(stopwatchValuesForApi(submitted)),
    });
    if (started) {
      // Das Projekt bleibt gewählt. So braucht die nächste Zeit weniger Klicks (NFR-07).
      setValues((current) => ({ ...current, description: "" }));
    }
  }

  async function handleStop() {
    await run({ validate: noErrors, submit: () => onStop() });
  }

  return (
    <section aria-label="Stoppuhr" className="mb-6 grid gap-4 rounded-md border p-4">
      <ErrorBanner
        message={errors[GENERAL_ERROR]}
        onClose={() => setErrors((current) => withoutErrorsOf(current, GENERAL_ERROR))}
      />

      {loadError && <p role="alert" className="text-sm text-destructive">{loadError}</p>}
      <RunningEntry running={running} disabled={isSubmitting} onStop={handleStop} />

      <form noValidate onSubmit={handleStart} className="grid items-start gap-4 sm:grid-cols-[1fr_2fr_auto]">
        <SelectField
          id="stopwatch-project"
          name="projectId"
          label="Projekt"
          options={options}
          value={values.projectId}
          onChange={handleChange}
          error={errors.projectId}
          disabled={isSubmitting || isLoadingProjects}
        />
        <TextareaField
          id="stopwatch-description"
          name="description"
          label="Beschreibung"
          minHeight="min-h-16"
          placeholder="Ctrl+Enter startet"
          maxLength={MAX_DESCRIPTION_LENGTH}
          value={values.description}
          onChange={handleChange}
          onKeyDown={submitOnCtrlEnter}
          error={errors.description}
          disabled={isSubmitting}
        />
        <Button type="submit" className="sm:mt-5" disabled={isSubmitting}>
          <Play aria-hidden="true" data-icon="inline-start" />
          Starten
        </Button>
      </form>

      {!isLoadingProjects && options.length === 0 && <p className="text-sm text-muted-foreground">{NO_PROJECT_MESSAGE}</p>}
      {/* Immer sichtbar, auch leer. Sonst lesen Screenreader eine neue Meldung nicht zuverlässig vor. */}
      <p role="status" className="min-h-5 text-sm font-medium">{message}</p>
    </section>
  );
}

/** Laufende Zeit mit "Stoppen". Ohne laufende Zeit zeigt sie nichts (AK-15.3). */
export function RunningEntry({ running, disabled, onStop }) {
  if (!running) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="min-w-0 wrap-anywhere">
        <span className="font-medium">{running.projectName}</span>: <span className="whitespace-pre-wrap">{running.description}</span>
        <span className="block text-sm text-muted-foreground">{runningSinceText(running)}</span>
      </p>
      <Button type="button" variant="destructive" disabled={disabled} onClick={onStop}>
        <Square aria-hidden="true" data-icon="inline-start" />
        Stoppen
      </Button>
    </div>
  );
}

export default Stopwatch;
