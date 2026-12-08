import { useState } from "react";
import { Button } from "@/components/ui/button";
import ErrorBanner from "@/components/ErrorBanner";
import FormField from "@/components/FormField";
import { GENERAL_ERROR } from "@/lib/formErrors";
import { submitAuthForm } from "@/lib/submitAuthForm";

const EMPTY_VALUES = { username: "", password: "" };

/**
 * Gemeinsames Formular für Registrieren und Anmelden.
 *
 * Die Seiten legen fest, was sich unterscheidet: Titel, Prüfung, Anfrage und Texte.
 *
 * @param {{
 *   title: string,
 *   submitLabel: string,
 *   submittingLabel: string,
 *   passwordAutoComplete: "current-password" | "new-password",
 *   validate: (values: object) => Record<string, string>,
 *   submit: (values: object) => Promise<object>,
 *   onSuccess: (user: object) => void,
 *   children?: React.ReactNode,
 * }} props children erscheint unter dem Formular, zum Beispiel ein Link zur anderen Seite
 */
function AuthForm({
  title,
  submitLabel,
  submittingLabel,
  passwordAutoComplete,
  validate,
  submit,
  onSuccess,
  children,
}) {
  const [values, setValues] = useState(EMPTY_VALUES);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  function closeGeneralError() {
    setErrors((current) => ({ ...current, [GENERAL_ERROR]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSubmitting(true);
    const result = await submitAuthForm({ values, validate, submit });
    setIsSubmitting(false);
    setErrors(result.errors);

    if (result.user) {
      onSuccess(result.user);
    }
  }

  let buttonLabel = submitLabel;
  if (isSubmitting) {
    buttonLabel = submittingLabel;
  }

  return (
    <section className="mx-auto w-full max-w-sm">
      <h2 className="mb-6 text-2xl font-semibold">{title}</h2>

      <ErrorBanner message={errors[GENERAL_ERROR]} onClose={closeGeneralError} />

      <form noValidate onSubmit={handleSubmit} className="grid gap-4">
        <FormField
          id="username"
          name="username"
          label="Benutzername"
          autoComplete="username"
          value={values.username}
          onChange={handleChange}
          error={errors.username}
        />
        <FormField
          id="password"
          name="password"
          type="password"
          label="Passwort"
          autoComplete={passwordAutoComplete}
          value={values.password}
          onChange={handleChange}
          error={errors.password}
        />
        <Button type="submit" disabled={isSubmitting}>
          {buttonLabel}
        </Button>
      </form>

      <div className="mt-4 text-sm text-muted-foreground">{children}</div>
    </section>
  );
}

export default AuthForm;