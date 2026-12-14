import { useState } from "react";
import { Button } from "@/components/ui/button";
import ErrorBanner from "@/components/ErrorBanner";
import FormField from "@/components/FormField";
import MissingFieldsNotice from "@/components/MissingFieldsNotice";
import { GENERAL_ERROR } from "@/lib/formErrors";
import { submitForm } from "@/lib/submitForm";
import {
  CUSTOMER_TYPE,
  MAX_TEXT_LENGTH,
  customerFieldNames,
  emptyCustomerValues,
  missingFieldsMessage,
  validateCustomer,
  valuesFromCustomer,
  withCustomerType,
} from "@/lib/customerFormRules";

/** Bezeichnung je Art für Auswahl und Anzeige. */
const TYPE_LABELS = new Map([
  [CUSTOMER_TYPE.COMPANY, "Firma"],
  [CUSTOMER_TYPE.PRIVATE, "Privatperson"],
]);

/** Beschriftung und autoComplete je Feld. Freiwillige Felder sind als solche bezeichnet (AK-05.4). */
const FIELD_SETTINGS = new Map([
  ["companyName", { label: "Firmenname", autoComplete: "organization" }],
  ["contactPerson", { label: "Kontaktperson (freiwillig)", autoComplete: "name" }],
  ["uidNumber", { label: "UID-Nummer (freiwillig)", autoComplete: "off" }],
  ["firstName", { label: "Vorname", autoComplete: "given-name" }],
  ["lastName", { label: "Nachname", autoComplete: "family-name" }],
  ["street", { label: "Strasse", autoComplete: "street-address" }],
  ["zip", { label: "PLZ", autoComplete: "postal-code" }],
  ["city", { label: "Ort", autoComplete: "address-level2" }],
  ["country", { label: "Land", autoComplete: "country-name" }],
]);

/**
 * Formular für "Kunde erfassen" (US-05, US-06) und "Kunde bearbeiten" (US-07).
 *
 * Ohne customer erfasst es einen neuen Kunden. Die Art ist wählbar, das Land mit "Schweiz" vorbelegt (FR-09).
 * Mit customer bearbeitet es diesen Kunden. Die Art ist dann fest (AK-07.3).
 * Jeder Fehler erscheint beim betroffenen Feld (AK-05.2, AK-06.2, NFR-03), andere über dem Formular.
 * Sind Pflichtfelder leer, nennt eine Sammelmeldung über dem Formular alle auf einmal (A-14).
 *
 * @param {{
 *   customer?: object,
 *   onSubmit: (values: object) => Promise<object>,
 *   onSaved: (customer: object) => void,
 *   onCancel: () => void,
 * }} props onSubmit sendet die Werte an die API, onSaved erhält den gespeicherten Kunden
 */
function CustomerForm({ customer, onSubmit, onSaved, onCancel }) {
  const isEditing = customer !== undefined;
  const [values, setValues] = useState(() => initialValues(customer));
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  function handleTypeChange(event) {
    setValues((current) => withCustomerType(current, event.target.value));
    setErrors({});
  }

  function closeGeneralError() {
    setErrors((current) => ({ ...current, [GENERAL_ERROR]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSubmitting(true);
    const { result, errors: newErrors } = await submitForm({
      values,
      validate: validateCustomer,
      submit: onSubmit,
      fieldNames: customerFieldNames(values.type),
    });
    setIsSubmitting(false);
    setErrors(newErrors);

    if (result) {
      onSaved(result);
    }
  }

  let title = "Kunde erfassen";
  if (isEditing) {
    title = `Kunde "${customer.displayName}" bearbeiten`;
  }

  let submitLabel = "Speichern";
  if (isSubmitting) {
    submitLabel = "Wird gespeichert ...";
  }

  const fields = customerFieldNames(values.type).filter((field) => field !== "type");

  return (
    <section className="w-full max-w-lg">
      <h3 className="mb-4 text-xl font-semibold">{title}</h3>

      <ErrorBanner message={errors[GENERAL_ERROR]} onClose={closeGeneralError} />
      <MissingFieldsNotice message={missingFieldsMessage(errors, values.type, labelOf)} />

      <form noValidate onSubmit={handleSubmit} className="grid gap-4">
        <TypeChoice
          isEditing={isEditing}
          type={values.type}
          error={errors.type}
          onChange={handleTypeChange}
        />

        {fields.map((field) => (
          <FormField
            key={field}
            id={`customer-${field}`}
            name={field}
            label={FIELD_SETTINGS.get(field).label}
            autoComplete={FIELD_SETTINGS.get(field).autoComplete}
            maxLength={MAX_TEXT_LENGTH}
            value={values[field]}
            onChange={handleChange}
            error={errors[field]}
          />
        ))}

        <div className="flex gap-2">
          <Button type="submit" disabled={isSubmitting}>
            {submitLabel}
          </Button>
          <Button type="button" variant="outline" disabled={isSubmitting} onClick={onCancel}>
            Abbrechen
          </Button>
        </div>
      </form>
    </section>
  );
}

/**
 * Art des Kunden: beim Erfassen wählbar, beim Bearbeiten nur angezeigt (AK-07.3).
 */
function TypeChoice({ isEditing, type, error, onChange }) {
  if (isEditing) {
    return (
      <p className="text-sm">
        <span className="font-medium">Art:</span> {TYPE_LABELS.get(type)}
      </p>
    );
  }

  let describedBy;
  if (error) {
    describedBy = "customer-type-error";
  }

  return (
    <fieldset className="grid gap-1.5" aria-describedby={describedBy}>
      <legend className="mb-1.5 text-sm font-medium">Art des Kunden</legend>
      <div className="flex gap-6">
        {[...TYPE_LABELS].map(([value, label]) => (
          <label key={value} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="type"
              value={value}
              checked={type === value}
              onChange={onChange}
              className="accent-primary"
            />
            {label}
          </label>
        ))}
      </div>
      {error && (
        <p id="customer-type-error" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function labelOf(field) {
  return FIELD_SETTINGS.get(field).label;
}

function initialValues(customer) {
  if (customer === undefined) {
    return emptyCustomerValues(CUSTOMER_TYPE.COMPANY);
  }
  return valuesFromCustomer(customer);
}

export default CustomerForm;
