import { hasNoErrors } from "./authFormRules.js";
import { formErrorsFrom } from "./formErrors.js";

/** Die Felder der Formulare Registrieren und Anmelden. */
export const AUTH_FIELDS = ["username", "password"];

/**
 * Ablauf beim Absenden von Registrieren und Anmelden.
 *
 * 1. Eingaben prüfen. Bei einem Fehler wird keine Anfrage gesendet (AK-01.3).
 * 2. Anfrage senden.
 * 3. Fehler der API dem Feld oder allgemein zuordnen (NFR-03).
 *
 * @param {{
 *   values: { username: string, password: string },
 *   validate: (values: object) => Record<string, string>,
 *   submit: (values: object) => Promise<object>,
 * }} form
 * @returns {Promise<{ user: object | null, errors: Record<string, string> }>}
 *   user ist gesetzt, wenn die Anfrage gelungen ist; sonst stehen die Meldungen in errors
 */
export async function submitAuthForm({ values, validate, submit }) {
  const inputErrors = validate(values);
  if (!hasNoErrors(inputErrors)) {
    return { user: null, errors: inputErrors };
  }

  try {
    const user = await submit(values);
    return { user, errors: {} };
  } catch (error) {
    return { user: null, errors: formErrorsFrom(error, AUTH_FIELDS) };
  }
}