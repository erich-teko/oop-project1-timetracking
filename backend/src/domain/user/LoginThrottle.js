const MILLISECONDS_PER_MINUTE = 60 * 1000;
const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * MILLISECONDS_PER_MINUTE;
const LOCK_DURATION_MS = 15 * MILLISECONDS_PER_MINUTE;

/**
 * Sperrt die Anmeldung nach zu vielen Fehlversuchen (FR-06).
 *
 * Jeder Versuch zählt schon beim Beginn, bevor das Passwort geprüft ist.
 * Eine erfolgreiche Anmeldung setzt den Zähler zurück, darum zählen am Ende nur Fehlversuche.
 * So greift die Sperre auch bei gleichzeitigen Anfragen.
 *
 * Die Zähler liegen im Speicher und gehen beim Neustart verloren (A-09).
 */
export class LoginThrottle {
  #clock;
  #attempts = new Map();
  #lockedUntil = new Map();

  constructor({ clock }) {
    this.#clock = clock;
  }

  /**
   * Prüft die Sperre und zählt den Versuch in einem Schritt.
   * Dazwischen steht kein await. Darum kann keine gleichzeitige Anfrage dazwischenkommen.
   * @param {string} username
   * @returns {boolean} true, wenn der Versuch erlaubt ist, false bei einer Sperre
   */
  tryAttempt(username) {
    if (this.isLocked(username)) {
      return false;
    }

    const now = this.#nowMs();
    const recent = this.#recentAttempts(username, now);
    recent.push(now);
    this.#attempts.set(username, recent);

    if (recent.length >= MAX_ATTEMPTS) {
      this.#lockedUntil.set(username, now + LOCK_DURATION_MS);
    }
    return true;
  }

  isLocked(username) {
    const lockEnd = this.#lockedUntil.get(username);
    if (lockEnd === undefined) {
      return false;
    }

    return this.#nowMs() < lockEnd;
  }

  recordSuccess(username) {
    this.#attempts.delete(username);
    this.#lockedUntil.delete(username);
  }

  #recentAttempts(username, now) {
    const previous = this.#attempts.get(username);
    if (previous === undefined) {
      return [];
    }

    return previous.filter((timestamp) => now - timestamp < ATTEMPT_WINDOW_MS);
  }

  #nowMs() {
    return this.#clock.now().getTime();
  }
}