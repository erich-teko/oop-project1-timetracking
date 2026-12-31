import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import CorrectionDialog from "@/components/CorrectionDialog";
import DateTimeField from "@/components/DateTimeField";
import ErrorBanner from "@/components/ErrorBanner";
import SelectField from "@/components/SelectField";
import TextareaField from "@/components/TextareaField";
import { GENERAL_ERROR } from "@/lib/formErrors";
import { saveOrPropose } from "@/lib/saveOrPropose";
import { submitForm } from "@/lib/submitForm";
import {
  MAX_DESCRIPTION_LENGTH,
  TIME_ENTRY_FIELD_NAMES,
  dateTimeError,
  emptyTimeEntryValues,
  incompleteFieldNames,
  knownEnd,
  timeEntryValuesForApi,
  validateTimeEntry,
  valuesAfterStop,
  valuesFromTimeEntry,
  withoutErrorsOf,
} from "@/lib/timeEntryFormRules";

const NO_PROJECT_MESSAGE = 'Es gibt noch kein aktives Projekt. Bitte zuerst unter "Projekte" ein Projekt erfassen.';
const OPEN_END_HINT = "Ohne Uhrzeit läuft die Zeit weiter.";

/**
 * Formular für "Zeit erfassen" (US-16) und "Zeit bearbeiten" (US-17).
 *
 * Ohne entry erfasst es eine neue Zeit am angezeigten Tag. Mit entry bearbeitet es diese Zeit.
 * Ist beim Ende keine Uhrzeit eingegeben, ist die Zeit offen. Ein unvollständiges Ende ist ein Fehler (A-21).
 * Wird die laufende Zeit im offenen Formular gestoppt, übernimmt es das Ende (A-26).
 * Weiss es nichts davon, lehnt das Backend das Speichern ab, statt die Zeit wieder zu öffnen.
 * Überschneidet sich die Zeit mit anderen, fragt der Korrekturdialog nach (US-20, AK-17.4).
 * Nach "Abbrechen" im Dialog bleibt das Formular mit allen Eingaben offen (AK-21.2).
 * Meldungen erscheinen beim betroffenen Feld, andere über dem Formular (NFR-03).
 *
 * @param {{
 *   entry?: import("@/api/timeEntryApi").DayListEntry,
 *   date: string,
 *   projects: Array<{ value: number, label: string }>,
 *   isLocked?: boolean,
 *   stoppedEntry?: import("@/api/stopwatchApi").StoppedEntry | null,
 *   onSubmit: (
 *     values: import("@/api/timeEntryApi").TimeEntryValues,
 *     confirmedFingerprint?: string,
 *   ) => Promise<import("@/api/timeEntryApi").SavedTimeEntry>,
 *   onSaved: (saved: import("@/api/timeEntryApi").SavedTimeEntry) => void,
 *   onCancel: () => void,
 * }} props entry ist der aktuelle Stand des Eintrags, date ist der angezeigte Tag im Format JJJJ-MM-TT, projects die wählbaren Projekte.
 *   isLocked sperrt "Speichern", solange die Stoppuhr eine Zeit startet oder stoppt. stoppedEntry ist die zuletzt gestoppte Zeit.
 */
function TimeEntryForm({ entry, date, projects, isLocked = false, stoppedEntry = null, onSubmit, onSaved, onCancel }) {
  const [values, setValues] = useState(() => initialValues(entry, date));
  // Vor dem Öffnen gestoppte Zeiten zählen nicht. Die Zeit kann seither bewusst wieder geöffnet sein (A-21).
  const [stoppedBefore] = useState(stoppedEntry);
  const [expectsRunning, setExpectsRunning] = useState(entry !== undefined && entry.isRunning);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Der letzte Vorschlag bleibt stehen, damit der Dialog beim Schliessen nicht leer wird.
  const [proposal, setProposal] = useState(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const submitButtonRef = useRef(null);

  // React empfiehlt für geänderte Props das Anpassen beim Rendern statt in einem Effekt.
  // Das Ende wird nur einmal übernommen. Wer es danach leert, öffnet die Zeit bewusst wieder.
  let newlyStopped = null;
  if (stoppedEntry !== stoppedBefore) {
    newlyStopped = stoppedEntry;
  }
  const end = knownEnd(entry, newlyStopped);
  if (expectsRunning && end !== null) {
    setExpectsRunning(false);
    setValues((current) => valuesAfterStop(current, end));
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => withoutErrorsOf(current, name));
  }

  function closeGeneralError() {
    setErrors((current) => withoutErrorsOf(current, GENERAL_ERROR));
  }

  function handleSubmit(event) {
    event.preventDefault();
    return save({ incompleteFields: incompleteFieldNames(event.currentTarget.querySelectorAll("input")) });
  }

  /** Ohne Fingerabdruck ist noch kein Vorschlag bestätigt. */
  async function save({ confirmedFingerprint, incompleteFields }) {
    setIsSubmitting(true);
    const { result, errors: newErrors } = await submitForm({
      values,
      validate: (entered) => validateTimeEntry(entered, incompleteFields),
      submit: (submitted) => saveOrPropose(
        () => onSubmit(timeEntryValuesForApi(submitted, expectsRunning), confirmedFingerprint),
      ),
      fieldNames: TIME_ENTRY_FIELD_NAMES,
    });
    setIsSubmitting(false);
    setErrors(newErrors);

    if (result?.proposal) {
      setProposal(result.proposal);
      setIsDialogOpen(true);
      return;
    }

    setIsDialogOpen(false);
    if (result) {
      onSaved(result.saved);
    }
  }

  let title = "Zeit erfassen";
  if (entry !== undefined) {
    title = "Zeit bearbeiten";
  }

  let submitLabel = "Speichern";
  if (isSubmitting) {
    submitLabel = "Wird gespeichert ...";
  }

  return (
    <section className="w-full max-w-lg">
      <h3 className="mb-4 text-xl font-semibold">{title}</h3>

      <ErrorBanner message={errors[GENERAL_ERROR]} onClose={closeGeneralError} />

      <form noValidate onSubmit={handleSubmit} className="grid gap-4">
        <SelectField
          id="time-entry-project"
          name="projectId"
          label="Projekt"
          options={projects}
          value={values.projectId}
          onChange={handleChange}
          error={errors.projectId}
          disabled={isSubmitting}
        />
        {projects.length === 0 && <p className="text-sm text-muted-foreground">{NO_PROJECT_MESSAGE}</p>}

        <TextareaField
          id="time-entry-description"
          name="description"
          label="Beschreibung"
          maxLength={MAX_DESCRIPTION_LENGTH}
          value={values.description}
          onChange={handleChange}
          error={errors.description}
          disabled={isSubmitting}
        />

        <DateTimeField
          id="time-entry-start"
          name="start"
          label="Beginn"
          date={values.startDate}
          time={values.startTime}
          onChange={handleChange}
          error={dateTimeError(errors, "start")}
          disabled={isSubmitting}
        />

        <DateTimeField
          id="time-entry-end"
          name="end"
          label="Ende"
          date={values.endDate}
          time={values.endTime}
          hint={OPEN_END_HINT}
          onChange={handleChange}
          error={dateTimeError(errors, "end")}
          disabled={isSubmitting}
        />

        <div className="flex gap-2">
          <Button ref={submitButtonRef} type="submit" disabled={isSubmitting || isLocked}>
            {submitLabel}
          </Button>
          <Button type="button" variant="outline" disabled={isSubmitting} onClick={onCancel}>
            Abbrechen
          </Button>
        </div>
      </form>

      {proposal !== null && (
        <CorrectionDialog
          proposal={proposal}
          open={isDialogOpen}
          isSubmitting={isSubmitting}
          onConfirm={(confirmedFingerprint) => save({ confirmedFingerprint })}
          onCancel={() => setIsDialogOpen(false)}
          returnFocusTo={submitButtonRef}
        />
      )}
    </section>
  );
}

function initialValues(entry, date) {
  if (entry === undefined) {
    return emptyTimeEntryValues(date);
  }
  return valuesFromTimeEntry(entry, date);
}

export default TimeEntryForm;
