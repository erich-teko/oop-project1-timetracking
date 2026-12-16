import { submitForm } from "./submitForm.js";

/** Die Felder der Formulare Registrieren und Anmelden. */
export const AUTH_FIELDS = ["username", "password"];

/**
 * Ablauf beim Absenden von Registrieren und Anmelden.
 * Den eigentlichen Ablauf übernimmt submitForm(). Bei einem Fehler in der Eingabe wird keine Anfrage gesendet (AK-01.3).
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
  const { result, errors } = await submitForm({ values, validate, submit, fieldNames: AUTH_FIELDS });
  return { user: result, errors };
}
