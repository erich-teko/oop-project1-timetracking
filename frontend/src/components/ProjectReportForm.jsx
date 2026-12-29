import { useState } from "react";
import { Button } from "@/components/ui/button";
import ErrorBanner from "@/components/ErrorBanner";
import PeriodField from "@/components/PeriodField";
import SelectField from "@/components/SelectField";
import { GENERAL_ERROR } from "@/lib/formErrors";
import {
  PROJECT_REPORT_FIELD_NAMES,
  emptyProjectReportValues,
  periodErrorFrom,
  validateProjectReport,
  withoutErrorsOf,
} from "@/lib/projectReportFormRules";
import { submitForm } from "@/lib/submitForm";

const NO_PROJECT_MESSAGE = 'Es gibt noch kein Projekt. Bitte zuerst unter "Projekte" ein Projekt erfassen.';

/**
 * Auswahl von Projekt und Zeitraum für die Projektauswertung (AK-25.1).
 *
 * Die Felder sind zu Beginn leer. "Auswerten" prüft die Eingaben und lädt die Auswertung (A-25).
 * Meldungen erscheinen beim betroffenen Feld, andere über dem Formular (NFR-03).
 *
 * @param {{
 *   projects: Array<{ value: number, label: string }>,
 *   today: string | undefined,
 *   onSubmit: (
 *     selection: import("@/lib/projectReportFormRules").ProjectReportFormValues,
 *   ) => Promise<import("@/api/reportApi").ProjectReport>,
 *   onResult: (report: import("@/api/reportApi").ProjectReport | null) => void,
 * }} props today ist der heutige Tag im Format JJJJ-MM-TT.
 *   onResult erhält null, wenn die Eingaben ungültig sind oder das Laden fehlschlägt
 */
function ProjectReportForm({ projects, today, onSubmit, onResult }) {
  const [values, setValues] = useState(emptyProjectReportValues);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  function changeValues(changes) {
    setValues((current) => ({ ...current, ...changes }));
    setErrors((current) => withoutErrorsOf(current, Object.keys(changes)));
  }

  function closeGeneralError() {
    setErrors((current) => withoutErrorsOf(current, [GENERAL_ERROR]));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSubmitting(true);
    const { result, errors: newErrors } = await submitForm({
      values,
      validate: validateProjectReport,
      submit: onSubmit,
      fieldNames: PROJECT_REPORT_FIELD_NAMES,
    });
    setIsSubmitting(false);
    setErrors(newErrors);
    onResult(result);
  }

  let submitLabel = "Auswerten";
  if (isSubmitting) {
    submitLabel = "Wird geladen ...";
  }

  return (
    <>
      <ErrorBanner message={errors[GENERAL_ERROR]} onClose={closeGeneralError} />

      <form noValidate onSubmit={handleSubmit} className="grid max-w-3xl items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="grid gap-1.5 sm:col-span-2">
          <SelectField
            id="project-report-project"
            name="projectId"
            label="Projekt"
            options={projects}
            value={values.projectId}
            onChange={(event) => changeValues({ projectId: event.target.value })}
            error={errors.projectId}
            disabled={isSubmitting}
          />
          {projects.length === 0 && <p className="text-sm text-muted-foreground">{NO_PROJECT_MESSAGE}</p>}
        </div>

        <div className="sm:col-span-2">
          <PeriodField
            id="project-report-period"
            label="Zeitraum"
            from={values.from}
            to={values.to}
            today={today}
            onSelect={changeValues}
            error={periodErrorFrom(errors)}
            disabled={isSubmitting}
          />
        </div>

        <Button type="submit" disabled={isSubmitting} className="justify-self-start">
          {submitLabel}
        </Button>
      </form>
    </>
  );
}

export default ProjectReportForm;
