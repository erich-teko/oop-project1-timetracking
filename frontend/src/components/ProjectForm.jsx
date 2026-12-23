import { useState } from "react";
import { Button } from "@/components/ui/button";
import ErrorBanner from "@/components/ErrorBanner";
import FormField from "@/components/FormField";
import SelectField from "@/components/SelectField";
import TextareaField from "@/components/TextareaField";
import { GENERAL_ERROR } from "@/lib/formErrors";
import { submitForm } from "@/lib/submitForm";
import {
  emptyProjectValues,
  validateProject,
  valuesFromProject,
} from "@/lib/projectFormRules";

const PROJECT_FIELD_NAMES = ["customerId", "name", "description", "targetHours"];

/**
 * Formular für Projekte erfassen und bearbeiten (US-10, US-11).
 *
 * Beim Bearbeiten bleibt der Kunde fest (AK-11.3). API- und Eingabefehler erscheinen
 * direkt am Feld; allgemeine Fehler stehen über dem Formular (NFR-03).
 *
 * @param {{
 *   project?: object,
 *   customers: Array<{ id: number, displayName: string }>,
 *   customerName?: string,
 *   onSubmit: (values: object) => Promise<object>,
 *   onSaved: (project: object) => void,
 *   onCancel: () => void,
 * }} props
 */
function ProjectForm({ project, customers, customerName, onSubmit, onSaved, onCancel }) {
  const isEditing = project !== undefined;
  const [values, setValues] = useState(() => initialValues(project));
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined, [GENERAL_ERROR]: undefined }));
  }

  function closeGeneralError() {
    setErrors((current) => ({ ...current, [GENERAL_ERROR]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSubmitting(true);
    const { result, errors: newErrors } = await submitForm({
      values,
      validate: (submittedValues) => validateProject(submittedValues, isEditing),
      submit: (submittedValues) => onSubmit(valuesForApi(submittedValues, isEditing)),
      fieldNames: PROJECT_FIELD_NAMES,
    });
    setIsSubmitting(false);
    setErrors(newErrors);

    if (result) {
      onSaved(result);
    }
  }

  const title = isEditing ? `Projekt "${project.name}" bearbeiten` : "Projekt erfassen";

  return (
    <section className="w-full max-w-lg">
      <h3 className="mb-4 text-xl font-semibold">{title}</h3>

      <ErrorBanner message={errors[GENERAL_ERROR]} onClose={closeGeneralError} />

      <form noValidate onSubmit={handleSubmit} className="grid gap-4">
        {isEditing ? (
          <p className="text-sm">
            <span className="font-medium">Kunde:</span> {customerName}
          </p>
        ) : (
          <SelectField
            id="project-customer"
            name="customerId"
            label="Kunde"
            options={customers.map(({ id, displayName }) => ({ value: id, label: displayName }))}
            value={values.customerId}
            error={errors.customerId}
            onChange={handleChange}
            disabled={isSubmitting}
          />
        )}

        <FormField
          id="project-name"
          name="name"
          label="Name"
          maxLength={80}
          value={values.name}
          onChange={handleChange}
          error={errors.name}
          disabled={isSubmitting}
        />

        <TextareaField
          id="project-description"
          name="description"
          label="Auftragsbeschreibung (optional)"
          maxLength={2000}
          value={values.description}
          error={errors.description}
          onChange={handleChange}
          disabled={isSubmitting}
        />

        <FormField
          id="project-target-hours"
          name="targetHours"
          label="Zielstunden"
          type="number"
          inputMode="decimal"
          min={1}
          max={9999}
          step={1}
          value={values.targetHours}
          onChange={handleChange}
          error={errors.targetHours}
          disabled={isSubmitting}
        />

        <div className="flex gap-2">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Wird gespeichert ..." : "Speichern"}
          </Button>
          <Button type="button" variant="outline" disabled={isSubmitting} onClick={onCancel}>
            Abbrechen
          </Button>
        </div>
      </form>
    </section>
  );
}

function initialValues(project) {
  if (project === undefined) {
    return emptyProjectValues();
  }
  return valuesFromProject(project);
}

function valuesForApi(values, isEditing) {
  const projectValues = {
    name: values.name,
    description: values.description,
    targetHours: Number(values.targetHours),
  };
  if (!isEditing) {
    projectValues.customerId = Number(values.customerId);
  }
  return projectValues;
}

export default ProjectForm;
