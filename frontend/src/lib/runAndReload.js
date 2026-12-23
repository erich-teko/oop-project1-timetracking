/**
 * Führt eine Änderung aus und lädt danach die Daten neu, bevor es zurückkommt.
 *
 * Neu geladen wird auch nach einem Fehler. Er kann heissen, dass der angezeigte Stand veraltet ist,
 * zum Beispiel wenn die Zeit in einem anderen Tab schon gestoppt wurde.
 *
 * @template T
 * @param {() => Promise<T>} change
 * @param {() => Promise<unknown>} reload
 * @returns {Promise<T>} Ergebnis der Änderung. Ihren Fehler gibt es unverändert weiter.
 */
export async function runAndReload(change, reload) {
  try {
    return await change();
  } finally {
    await reload();
  }
}
