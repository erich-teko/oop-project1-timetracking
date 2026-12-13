/**
 * Eingabehilfe für die Formulare Registrieren und Anmelden (NFR-02).
 *
 * Die Prüfungen sparen nur einen unnötigen Aufruf der API (AK-01.3, AK-01.4, AK-01.8).
 * Verbindlich prüft das Backend: Username (FR-03) und PasswordPolicy (FR-04, FR-05).
 * Ändern sich die Grenzen dort, müssen sie hier nachgeführt werden.
 */

const USERNAME_MIN_LENGTH = 3;
const USERNAME_MAX_LENGTH = 30;
const USERNAME_ALLOWED_PATTERN = /^[a-z0-9._-]+$/;
const PASSWORD_MIN_LENGTH = 12;
const PASSWORD_MAX_LENGTH = 64;

/**
 * Prüft die Eingaben der Registrierung.
 * @param {{ username: string, password: string }} values
 * @returns {{ username?: string, password?: string }} Meldung pro Feld, leer wenn alles passt
 */
export function validateRegistration({ username, password }) {
  const errors = {};

  const usernameError = checkUsername(username);
  if (usernameError) {
    errors.username = usernameError;
  }

  const passwordError = checkPassword(password);
  if (passwordError) {
    errors.password = passwordError;
  }

  return errors;
}

/**
 * Prüft die Eingaben der Anmeldung. Hier zählt nur, dass beide Felder ausgefüllt sind.
 * Die Regeln für neue Konten gelten bei der Anmeldung nicht.
 * Ob die Daten stimmen, entscheidet allein das Backend (AK-02.2, AK-02.3).
 * @param {{ username: string, password: string }} values
 * @returns {{ username?: string, password?: string }} Meldung pro Feld, leer wenn alles passt
 */
export function validateLogin({ username, password }) {
  const errors = {};

  if (username === "") {
    errors.username = "Bitte einen Benutzernamen eingeben.";
  }

  if (password === "") {
    errors.password = "Bitte ein Passwort eingeben.";
  }

  return errors;
}

/** @returns {boolean} true, wenn das Ergebnis einer Prüfung keine Meldung enthält */
export function hasNoErrors(errors) {
  return Object.keys(errors).length === 0;
}

function checkUsername(username) {
  if (username === "") {
    return "Bitte einen Benutzernamen eingeben.";
  }

  // Das Backend speichert den Namen in Kleinbuchstaben (FR-02). "Anna.Muster" ist also gültig.
  const normalized = username.toLowerCase();

  if (normalized.length < USERNAME_MIN_LENGTH || normalized.length > USERNAME_MAX_LENGTH) {
    return `Der Benutzername muss ${USERNAME_MIN_LENGTH} bis ${USERNAME_MAX_LENGTH} Zeichen lang sein.`;
  }

  if (!USERNAME_ALLOWED_PATTERN.test(normalized)) {
    return "Erlaubt sind nur a–z, 0–9, Punkt, Bindestrich und Unterstrich.";
  }

  return null;
}

function checkPassword(password) {
  if (password === "") {
    return "Bitte ein Passwort eingeben.";
  }

  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    return `Das Passwort muss ${PASSWORD_MIN_LENGTH} bis ${PASSWORD_MAX_LENGTH} Zeichen lang sein.`;
  }

  return null;
}