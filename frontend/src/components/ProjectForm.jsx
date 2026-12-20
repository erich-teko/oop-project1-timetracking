import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import ErrorBanner from "@/components/ErrorBanner";
import FormField from "@/components/FormField";
import { GENERAL_ERROR } from "@/lib/formErrors";
import { submitForm } from "@/lib/submitForm";
import {
  emptyProjectValues,
  validateProject,
  valuesFromProject,
} from "@/lib/projectFormRules";

const PROJECT_FIELD_NAMES = ["customerId", "name", "description", "targetHours"];
const SELECT_CLASS =
  "h-8 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 py-1 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive md:text-sm";
const TEXTAREA_CLASS =
  "min-h-24 w-full rounded-lg border border-input bg-background px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive";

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
          <CustomerField
            customers={customers}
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

        <DescriptionField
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

function CustomerField({ customers, value, error, onChange, disabled }) {
  const errorId = "project-customer-error";

  return (
    <div className="grid gap-1.5">
      <Label htmlFor="project-customer">Kunde</Label>
      <select
        id="project-customer"
        name="customerId"
        className={SELECT_CLASS}
        value={value}
        onChange={onChange}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        disabled={disabled}
      >
        <option value="">Bitte auswählen</option>
        {customers.map((customer) => (
          <option key={customer.id} value={customer.id}>
            {customer.displayName}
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

function DescriptionField({ value, error, onChange, disabled }) {
  const errorId = "project-description-error";

  return (
    <div className="grid gap-1.5">
      <Label htmlFor="project-description">Auftragsbeschreibung (optional)</Label>
      <textarea
        id="project-description"
        name="description"
        className={TEXTAREA_CLASS}
        maxLength={2000}
        value={value}
        onChange={onChange}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        disabled={disabled}
      />
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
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
