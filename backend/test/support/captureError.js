/**
 * Führt fn aus und gibt den geworfenen Fehler zurück, damit ein Test Feld und Meldung prüfen kann.
 * Schlägt fehl, wenn gar kein Fehler geworfen wird.
 *
 * @param {() => unknown} fn
 * @returns {Error}
 */
export function captureError(fn) {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('Es wurde ein Fehler erwartet, aber keiner geworfen.');
}
