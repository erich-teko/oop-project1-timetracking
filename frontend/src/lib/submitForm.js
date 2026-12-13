import { formErrorsFrom, hasNoErrors } from "./formErrors.js";

/**
 * Ablauf beim Absenden eines Formulars, ohne DOM und darum direkt testbar.
 *
 * 1. Eingaben prüfen (Eingabehilfe, NFR-02). Bei einem Fehler wird keine Anfrage gesendet.
 * 2. Anfrage senden.
 * 3. Fehler der API dem Feld oder allgemein zuordnen (NFR-03).
 *
 * @param {{
 *   values: object,
 *   validate: (values: object) => Record<string, string>,
 *   submit: (values: object) => Promise<unknown>,
 *   fieldNames: string[],
 * }} form fieldNames: Felder des Formulars, bei denen eine Meldung der API erscheinen kann
 * @returns {Promise<{ result: unknown, errors: Record<string, string> }>}
 *   result ist die Antwort der API, wenn die Anfrage gelungen ist, sonst null. Die Meldungen stehen in errors.
 */
export async function submitForm({ values, validate, submit, fieldNames }) {
  const inputErrors = validate(values);
  if (!hasNoErrors(inputErrors)) {
    return { result: null, errors: inputErrors };
  }

  try {
    const result = await submit(values);
    return { result, errors: {} };
  } catch (error) {
    return { result: null, errors: formErrorsFrom(error, fieldNames) };
  }
}
