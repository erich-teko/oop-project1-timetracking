import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import CorrectionDialog from "@/components/CorrectionDialog";
import DateTimeField from "@/components/DateTimeField";
import ErrorBanner from "@/components/ErrorBanner";
import FormField from "@/components/FormField";
import SelectField from "@/components/SelectField";
import { GENERAL_ERROR } from "@/lib/formErrors";
import { saveOrPropose } from "@/lib/saveOrPropose";
import { submitForm } from "@/lib/submitForm";
import {
  MAX_DESCRIPTION_LENGTH,
  TIME_ENTRY_FIELD_NAMES,
  dateTimeError,
  emptyTimeEntryValues,
  timeEntryValuesForApi,
  validateTimeEntry,
  valuesFromTimeEntry,
  withoutErrorsOf,
} from "@/lib/timeEntryFormRules";

const NO_PROJECT_MESSAGE = 'Es gibt noch kein aktives Projekt. Bitte zuerst unter "Projekte" ein Projekt erfassen.';
const RUNNING_HINT = "Leer lassen, wenn die Zeit weiterläuft.";

/**
 * Formular für "Zeit erfassen" (US-16) und "Zeit bearbeiten" (US-17).
 *
 * Ohne entry erfasst es eine neue Zeit am angezeigten Tag. Mit entry bearbeitet es diese Zeit.
 * Eine laufende Zeit darf ohne Ende bleiben.
 * Überschneidet sich die Zeit mit anderen, fragt der Korrekturdialog nach (US-20, AK-17.4).
 * Nach "Abbrechen" im Dialog bleibt das Formular mit allen Eingaben offen (AK-21.2).
 * Meldungen erscheinen beim betroffenen Feld, andere über dem Formular (NFR-03).
 *
 * @param {{
 *   entry?: import("@/api/timeEntryApi").DayListEntry,
 *   date: string,
 *   projects: Array<{ value: number, label: string }>,
 *   onSubmit: (
 *     values: import("@/api/timeEntryApi").TimeEntryValues,
 *     confirmedFingerprint?: string,
 *   ) => Promise<import("@/api/timeEntryApi").SavedTimeEntry>,
 *   onSaved: (saved: import("@/api/timeEntryApi").SavedTimeEntry) => void,
 *   onCancel: () => void,
 * }} props date ist der angezeigte Tag im Format JJJJ-MM-TT, projects die wählbaren Projekte
 */
function TimeEntryForm({ entry, date, projects, onSubmit, onSaved, onCancel }) {
  const isRunning = entry !== undefined && entry.isRunning;
  const [values, setValues] = useState(() => initialValues(entry, date));
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Der letzte Vorschlag bleibt stehen, damit der Dialog beim Schliessen nicht leer wird.
  const [proposal, setProposal] = useState(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const submitButtonRef = useRef(null);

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
    return save();
  }

  /** Ohne Fingerabdruck ist noch kein Vorschlag bestätigt. */
  async function save(confirmedFingerprint) {
    setIsSubmitting(true);
    const { result, errors: newErrors } = await submitForm({
      values,
      validate: (submitted) => validateTimeEntry(submitted, { endIsOptional: isRunning }),
      submit: (submitted) => saveOrPropose(() => onSubmit(timeEntryValuesForApi(submitted), confirmedFingerprint)),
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

  let endHint;
  if (isRunning) {
    endHint = RUNNING_HINT;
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

        <FormField
          id="time-entry-description"
          name="description"
          label="Beschreibung"
          autoComplete="off"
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
          hint={endHint}
          date={values.endDate}
          time={values.endTime}
          onChange={handleChange}
          error={dateTimeError(errors, "end")}
          disabled={isSubmitting}
        />

        <div className="flex gap-2">
          <Button ref={submitButtonRef} type="submit" disabled={isSubmitting}>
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
          onConfirm={save}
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
